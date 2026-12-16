import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DEFAULT_BACKGROUND_ID, getBackgroundById } from '../game/backgrounds';
import { getSkinById, type SnakeSkin } from '../game/skins';
import {
  computeSnake3DDeathCameraPose,
  directionToYaw,
  FRUIT_3D_TYPES,
  type Snake3DActor,
} from '../game/snake3dEngine';
import {
  createFruit3DMesh,
  createOpenWorldFloorTexture,
  createSnake3DVisual,
  disposeOwnedResources,
  type Snake3DVisual,
} from '../game/snake3dMeshes';
import type { ArenaSnapshot, BackgroundThemeId } from '../game/types';
import { detectSoftwareWebGL } from './Snake3DCanvas';

interface Snake3DDeathPreviewProps {
  skin: SnakeSkin;
  snapshot?: ArenaSnapshot;
  backgroundId?: BackgroundThemeId;
  deathReason?: 'boundary' | 'collision' | 'self' | null;
}

export function Snake3DDeathPreview({
  skin,
  snapshot,
  backgroundId = DEFAULT_BACKGROUND_ID,
  deathReason = null,
}: Snake3DDeathPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const theme = getBackgroundById(backgroundId);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 176;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'gameover-3d-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const activeTheme = getBackgroundById(backgroundId);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(activeTheme.baseColor);
    scene.fog = new THREE.FogExp2(activeTheme.baseColor, 0.042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x090b12, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 36;
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.52);
    scene.add(rimLight);

    const gridCols = snapshot?.cols ?? 32;
    const gridRows = snapshot?.rows ?? 32;
    const gridSize = Math.max(16, gridCols, gridRows);
    const half = gridSize / 2;

    const showcaseGroup = new THREE.Group();
    scene.add(showcaseGroup);

    // Arena floor with exact theme texture + dark outer abyss
    const voidGeo = new THREE.PlaneGeometry(gridSize + 80, gridSize + 80);
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x090305 });
    const voidPlane = new THREE.Mesh(voidGeo, voidMat);
    voidPlane.rotation.x = -Math.PI / 2;
    voidPlane.position.y = -0.04;
    showcaseGroup.add(voidPlane);

    const floorTex = createOpenWorldFloorTexture(
      backgroundId,
      gridSize,
      renderer.capabilities.getMaxAnisotropy(),
    );
    const floorGeo = new THREE.PlaneGeometry(gridSize, gridSize);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      roughness: 0.76,
      metalness: 0.08,
    });
    const floorPlane = new THREE.Mesh(floorGeo, floorMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = 0;
    floorPlane.receiveShadow = true;
    showcaseGroup.add(floorPlane);

    // Build player + nearby actors from snapshot (fallback to coiled dead player if empty)
    const snapSnakes = snapshot?.snakes ?? [];
    const playerSnap = snapSnakes.find((s) => s.isPlayer) ?? {
      segments: [
        { x: 16, y: 16 },
        { x: 15, y: 16 },
        { x: 14, y: 16 },
        { x: 14, y: 17 },
        { x: 13, y: 17 },
        { x: 12, y: 17 },
      ],
      direction: 'RIGHT' as const,
      skinId: skin.id,
      alive: false,
      isPlayer: true,
    };

    const actors: Snake3DActor[] = [
      {
        id: 'death-player',
        name: 'Player',
        isBot: false,
        skinId: playerSnap.skinId || skin.id,
        color: skin.primaryColor,
        accentColor: skin.accentColor,
        hatStyle:
          skin.headStyle === 'crowned' || skin.headStyle === 'tri-crown'
            ? 'crown'
            : skin.headStyle === 'magnet-crest'
              ? 'horns'
              : 'none',
        segments: playerSnap.segments.map((p) => ({ ...p })),
        prevSegments: playerSnap.segments.map((p) => ({ ...p })),
        direction: playerSnap.direction,
        headYaw: directionToYaw(playerSnap.direction),
        directionQueue: [],
        score: 0,
        pendingGrowth: 0,
        moveAccumulatorMs: 0,
        alive: false,
        respawnTimerMs: 0,
        magnetMs: 0,
        shieldMs: 0,
        speedMs: 0,
        doubleFoodMs: 0,
      },
    ];

    snapSnakes
      .filter((s) => !s.isPlayer && s.alive && s.segments.length > 0)
      .slice(0, 4)
      .forEach((botSnap, idx) => {
        const bSkin = getSkinById(botSnap.skinId);
        actors.push({
          id: `death-bot-${idx}`,
          name: `Bot ${idx + 1}`,
          isBot: true,
          skinId: bSkin.id,
          color: bSkin.primaryColor,
          accentColor: bSkin.accentColor,
          hatStyle: 'none',
          segments: botSnap.segments.map((p) => ({ ...p })),
          prevSegments: botSnap.segments.map((p) => ({ ...p })),
          direction: botSnap.direction,
          headYaw: directionToYaw(botSnap.direction),
          directionQueue: [],
          score: 0,
          pendingGrowth: 0,
          moveAccumulatorMs: 0,
          alive: true,
          respawnTimerMs: 0,
          magnetMs: 0,
          shieldMs: 0,
          speedMs: 0,
          doubleFoodMs: 0,
        });
      });

    const snakeVisuals: { actor: Snake3DActor; visual: Snake3DVisual }[] = [];
    for (const actor of actors) {
      const visual = createSnake3DVisual(actor);
      visual.update(actor, gridSize, 1, 0, 1 / 60, actor.isBot ? 0 : 1);
      showcaseGroup.add(visual.root);
      snakeVisuals.push({ actor, visual });
    }

    // Add nearby 3D fruits from snapshot
    const fruitGroup = new THREE.Group();
    showcaseGroup.add(fruitGroup);
    const pHead = playerSnap.segments[0] ?? { x: Math.floor(gridCols / 2), y: Math.floor(gridRows / 2) };
    (snapshot?.foods ?? [])
      .filter((f) => Math.hypot(f.x - pHead.x, f.y - pHead.y) <= 10)
      .slice(0, 12)
      .forEach((f, idx) => {
        const fruitType = FRUIT_3D_TYPES[idx % FRUIT_3D_TYPES.length];
        const mesh = createFruit3DMesh(fruitType);
        mesh.position.set(f.x - half + 0.5, 0.08, f.y - half + 0.5);
        mesh.rotation.y = (idx * 0.9) % (Math.PI * 2);
        fruitGroup.add(mesh);
      });

    // If death was caused by the Red Boundary, render the exact glowing Red Boundary Line & pylons beside the crash site
    let boundaryHaloMat: THREE.MeshBasicMaterial | null = null;
    let boundaryCoreMat: THREE.MeshStandardMaterial | null = null;
    if (deathReason === 'boundary') {
      const distWest = pHead.x;
      const distEast = gridCols - 1 - pHead.x;
      const distNorth = pHead.y;
      const distSouth = gridRows - 1 - pHead.y;
      const minD = Math.min(distWest, distEast, distNorth, distSouth);

      boundaryHaloMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      boundaryCoreMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.35,
        roughness: 0.28,
        metalness: 0.12,
      });
      const glintMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5 });
      const railSpan = 28;
      const railGeo = new THREE.BoxGeometry(1, 1, 1);

      const isHorizontal = minD === distNorth || minD === distSouth;
      const edgeCoord =
        minD === distNorth
          ? -half
          : minD === distSouth
            ? gridRows - half
            : minD === distWest
              ? -half
              : gridCols - half;
      const centerAlong = isHorizontal
        ? pHead.x - half + 0.5
        : pHead.y - half + 0.5;

      const halo = new THREE.Mesh(railGeo, boundaryHaloMat);
      halo.scale.set(isHorizontal ? railSpan : 1.15, 0.02, isHorizontal ? 1.15 : railSpan);
      halo.position.set(
        isHorizontal ? centerAlong : edgeCoord,
        0.015,
        isHorizontal ? edgeCoord : centerAlong,
      );
      showcaseGroup.add(halo);

      const core = new THREE.Mesh(railGeo, boundaryCoreMat);
      core.scale.set(isHorizontal ? railSpan : 0.28, 0.24, isHorizontal ? 0.28 : railSpan);
      core.position.set(
        isHorizontal ? centerAlong : edgeCoord,
        0.12,
        isHorizontal ? edgeCoord : centerAlong,
      );
      showcaseGroup.add(core);

      const glint = new THREE.Mesh(railGeo, glintMat);
      glint.scale.set(isHorizontal ? railSpan : 0.09, 0.035, isHorizontal ? 0.09 : railSpan);
      glint.position.set(
        isHorizontal ? centerAlong : edgeCoord,
        0.255,
        isHorizontal ? edgeCoord : centerAlong,
      );
      showcaseGroup.add(glint);

      const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.52, 8);
      for (let offset = -12; offset <= 12; offset += 4) {
        const post = new THREE.Mesh(postGeo, boundaryCoreMat);
        post.position.set(
          isHorizontal ? centerAlong + offset : edgeCoord,
          0.26,
          isHorizontal ? edgeCoord : centerAlong + offset,
        );
        showcaseGroup.add(post);
      }
    }

    // Compute world bounds of the player's defeated body (first 14 segments) for crisp 3/4 framing
    const focusSegs = playerSnap.segments.slice(0, 14);
    let minWx = Infinity;
    let maxWx = -Infinity;
    let minWz = Infinity;
    let maxWz = -Infinity;
    let sumWx = 0;
    let sumWz = 0;
    for (const seg of focusSegs) {
      const wx = seg.x - half + 0.5;
      const wz = seg.y - half + 0.5;
      minWx = Math.min(minWx, wx);
      maxWx = Math.max(maxWx, wx);
      minWz = Math.min(minWz, wz);
      maxWz = Math.max(maxWz, wz);
      sumWx += wx;
      sumWz += wz;
    }
    const count = Math.max(1, focusSegs.length);
    const headWx = pHead.x - half + 0.5;
    const headWz = pHead.y - half + 0.5;
    const bodyCenterX = sumWx / count;
    const bodyCenterZ = sumWz / count;
    const bodyExtent = Math.max(2.2, Math.hypot(maxWx - minWx, maxWz - minWz));
    const headYaw = directionToYaw(playerSnap.direction);

    const camera = new THREE.PerspectiveCamera(
      38,
      width / Math.max(1, height),
      0.15,
      120,
    );
    const lookTarget = new THREE.Vector3();

    const applyCameraAndLights = (orbitAngleRad: number) => {
      const pose = computeSnake3DDeathCameraPose({
        headWorldX: headWx,
        headWorldZ: headWz,
        bodyCenterX,
        bodyCenterZ,
        bodyExtent,
        headYaw,
        orbitAngleRad,
      });
      camera.fov = pose.fov;
      camera.position.set(pose.posX, pose.posY, pose.posZ);
      lookTarget.set(pose.targetX, pose.targetY, pose.targetZ);
      camera.lookAt(lookTarget);

      keyLight.position.set(pose.targetX + 5.5, 11, pose.targetZ + 4.5);
      keyLight.target.position.copy(lookTarget);
      keyLight.target.updateMatrixWorld();

      rimLight.position.set(pose.targetX - 6, 5, pose.targetZ - 6);
      rimLight.target.position.copy(lookTarget);
      rimLight.target.updateMatrixWorld();
    };

    applyCameraAndLights(0);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Render frame 0 immediately so the 3D Death Screen never flashes empty
    renderer.render(scene, camera);

    let disposed = false;
    let rafId = 0;
    let pollTimerId = 0;
    const startMs = performance.now();

    const afterDraw = (next: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(next);
        return;
      }
      const gl = renderer.getContext();
      if (!(gl instanceof WebGL2RenderingContext)) {
        pollTimerId = window.setTimeout(() => {
          if (!disposed) rafId = window.requestAnimationFrame(next);
        }, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const deadline = performance.now() + 180;
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync
          ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
          : gl.SIGNALED;
        if (status === gl.UNSIGNALED && performance.now() < deadline) {
          pollTimerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          pollTimerId = window.setTimeout(() => {
            if (!disposed) rafId = window.requestAnimationFrame(next);
          }, 90);
        }
      };
      pollTimerId = window.setTimeout(poll, 5);
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const elapsedSec = (nowMs - startMs) / 1000;
      const orbitAngle = Math.sin(elapsedSec * 0.65) * 0.24;
      applyCameraAndLights(orbitAngle);

      for (const entry of snakeVisuals) {
        entry.visual.update(
          entry.actor,
          gridSize,
          1,
          elapsedSec,
          1 / 60,
          entry.actor.isBot ? 0 : 1,
        );
      }

      if (boundaryHaloMat && boundaryCoreMat) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.1);
        boundaryHaloMat.opacity = 0.22 + pulse * 0.14;
        boundaryCoreMat.emissiveIntensity = 0.9 + pulse * 0.45;
      }

      fruitGroup.children.forEach((child, idx) => {
        child.rotation.y = elapsedSec * 1.1 + idx * 0.9;
      });

      renderer.render(scene, camera);
      afterDraw(() => tick(performance.now()));
    };

    afterDraw(() => tick(performance.now()));

    const handleResize = () => {
      if (disposed) return;
      const w = container.clientWidth || 400;
      const h = container.clientHeight || 176;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(container);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(pollTimerId);
      resizeObserver?.disconnect();
      snakeVisuals.forEach((s) => s.visual.dispose());
      disposeOwnedResources(showcaseGroup);
      floorTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [skin, snapshot, backgroundId, deathReason]);

  return (
    <div
      ref={mountRef}
      data-testid="gameover-3d-preview"
      className="h-[158px] sm:h-[184px] w-full overflow-hidden"
      style={{ backgroundColor: theme.baseColor }}
      aria-hidden="true"
    />
  );
}
