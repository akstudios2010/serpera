import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DEFAULT_BACKGROUND_ID, getBackgroundById } from '../game/backgrounds';
import {
  drawCircularRadarMinimap,
  type RadarMinimapActor,
} from '../game/radarMinimap';
import {
  computeSnake3DCameraPose,
  computeSnake3DCameraSmoothingAlphas,
  directionToYaw,
  getSnake3DSpeedBaseMs,
  SNAKE_3D_GRID_SIZE,
  type Fruit3DItem,
  type PowerUp3DItem,
  type Snake3DState,
} from '../game/snake3dEngine';
import {
  buildOpenWorldArena3D,
  createFruit3DMesh,
  createPowerUp3DMesh,
  createSnake3DVisual,
  createWorldCollectible3DMesh,
  disposeOwnedResources,
  type ArenaEnvironment3D,
  type Snake3DVisual,
} from '../game/snake3dMeshes';
import type {
  BackgroundThemeId,
  GameState,
  WorldCollectibleItem,
} from '../game/types';

interface Snake3DCanvasProps {
  simStateRef: React.MutableRefObject<Snake3DState | null>;
  gameState: GameState;
  backgroundId?: BackgroundThemeId;
  minimapCanvasRef?: RefObject<HTMLCanvasElement | null>;
}

const CULL_DISTANCE_SQ = 75 * 75;

export function detectSoftwareWebGL(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|WARP/i.test(
      rendererStr,
    );
  } catch {
    return true;
  }
}

export function Snake3DCanvas({
  simStateRef,
  gameState,
  backgroundId = DEFAULT_BACKGROUND_ID,
  minimapCanvasRef,
}: Snake3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameStateRef = useRef<GameState>(gameState);
  const backgroundIdRef = useRef<BackgroundThemeId>(backgroundId);
  const minimapCanvasPropRef = useRef<RefObject<HTMLCanvasElement | null> | undefined>(
    minimapCanvasRef,
  );
  minimapCanvasPropRef.current = minimapCanvasRef;
  const resumeLoopRef = useRef<(() => void) | null>(null);
  const rebuildArenaRef = useRef<((bg: BackgroundThemeId, gridSize: number) => void) | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    gameStateRef.current = gameState;
    if (
      gameState === 'playing' ||
      gameState === 'paused' ||
      gameState === 'dying' ||
      gameState === 'gameover'
    ) {
      resumeLoopRef.current?.();
    }
  }, [gameState]);

  useEffect(() => {
    backgroundIdRef.current = backgroundId;
    const grid = simStateRef.current?.gridSize ?? SNAKE_3D_GRID_SIZE;
    rebuildArenaRef.current?.(backgroundId, grid);
  }, [backgroundId, simStateRef]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'snake3d-webgl-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const initialTheme = getBackgroundById(backgroundIdRef.current);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialTheme.baseColor);
    scene.fog = new THREE.FogExp2(initialTheme.baseColor, 0.0115);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.34;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(
      44,
      width / Math.max(1, height),
      0.25,
      160,
    );
    camera.position.set(10.6, 7.8, -6.8);
    camera.lookAt(0, 0.3, 0);

    // Balanced cool sky / dark ground hemisphere + crisp warm key directional light
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x090b12, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    keyLight.position.set(18, 36, 16);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 6;
      keyLight.shadow.camera.far = 90;
      keyLight.shadow.camera.left = -24;
      keyLight.shadow.camera.right = 24;
      keyLight.shadow.camera.top = 24;
      keyLight.shadow.camera.bottom = -24;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.42);
    fillLight.position.set(-18, 12, -16);
    scene.add(fillLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let currentArenaGrid = simStateRef.current?.gridSize ?? SNAKE_3D_GRID_SIZE;
    let currentArenaBg = backgroundIdRef.current;
    let arena: ArenaEnvironment3D = buildOpenWorldArena3D(
      currentArenaGrid,
      currentArenaBg,
      maxAniso,
    );
    scene.add(arena.group);

    rebuildArenaRef.current = (bg: BackgroundThemeId, gridSize: number) => {
      if (bg === currentArenaBg && gridSize === currentArenaGrid) return;
      currentArenaBg = bg;
      currentArenaGrid = gridSize;
      scene.remove(arena.group);
      arena.dispose();
      arena = buildOpenWorldArena3D(gridSize, bg, maxAniso);
      scene.add(arena.group);
      const t = getBackgroundById(bg);
      scene.background = new THREE.Color(t.baseColor);
      scene.fog = new THREE.FogExp2(t.baseColor, 0.0115);
      resumeLoopRef.current?.();
    };

    // Dynamic mesh pools keyed by simulation entity ID
    const snakeVisuals = new Map<string, Snake3DVisual>();
    const fruitMeshes = new Map<number, { mesh: THREE.Group; item: Fruit3DItem }>();
    const powerUpMeshes = new Map<number, { mesh: THREE.Group; item: PowerUp3DItem }>();
    const collectibleMeshes = new Map<
      string,
      { mesh: THREE.Group; item: WorldCollectibleItem }
    >();
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const camLookTarget = new THREE.Vector3(0, 0.35, 0);
    let camYaw = Math.PI / 2;
    let smoothedHeadX = 0.5;
    let smoothedHeadZ = 0.5;
    let prevMatchId = '';
    let deathElapsedSec = 0;
    const radarActors: RadarMinimapActor[] = [];
    let lastTimeMs = performance.now();
    let rafId = 0;
    let pollTimerId = 0;
    let disposed = false;
    let loopRunning = false;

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
        }, 16);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const deadline = performance.now() + 90;
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync
          ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
          : gl.SIGNALED;
        if (status === gl.UNSIGNALED && performance.now() < deadline) {
          pollTimerId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          pollTimerId = window.setTimeout(() => {
            if (!disposed) next();
          }, 16);
        }
      };
      pollTimerId = window.setTimeout(poll, 4);
    };

    const syncSceneToSim = (sim: Snake3DState, dtSec: number, timeSec: number) => {
      const gridSize = sim.gridSize;
      const half = gridSize / 2;

      if (gridSize !== currentArenaGrid) {
        rebuildArenaRef.current?.(currentArenaBg, gridSize);
      }

      if (sim.matchId !== prevMatchId) {
        prevMatchId = sim.matchId;
        deathElapsedSec = 0;
        snakeVisuals.forEach((v) => {
          dynamicGroup.remove(v.root);
          v.dispose();
        });
        snakeVisuals.clear();
        fruitMeshes.forEach((e) => {
          dynamicGroup.remove(e.mesh);
          disposeOwnedResources(e.mesh);
        });
        fruitMeshes.clear();
        powerUpMeshes.forEach((e) => {
          dynamicGroup.remove(e.mesh);
          disposeOwnedResources(e.mesh);
        });
        powerUpMeshes.clear();
        collectibleMeshes.forEach((e) => {
          dynamicGroup.remove(e.mesh);
          disposeOwnedResources(e.mesh);
        });
        collectibleMeshes.clear();

        const initPlayer = sim.snakes[0];
        const initPlayerHead = initPlayer?.segments[0];
        if (initPlayer && initPlayerHead) {
          camYaw =
            typeof initPlayer.headYaw === 'number' && Number.isFinite(initPlayer.headYaw)
              ? initPlayer.headYaw
              : directionToYaw(initPlayer.direction);
          smoothedHeadX = initPlayerHead.x - half + 0.5;
          smoothedHeadZ = initPlayerHead.y - half + 0.5;
        } else {
          camYaw = Math.PI / 2;
          smoothedHeadX = 0.5;
          smoothedHeadZ = 0.5;
        }
      }

      const simActive = sim.introPhase === 'active';
      const player = sim.snakes[0];
      const isPlayerDead = Boolean(player && !player.alive);
      if (isPlayerDead) {
        deathElapsedSec = Math.min(1.5, deathElapsedSec + dtSec);
      } else {
        deathElapsedSec = 0;
      }
      const deathProgress = isPlayerDead
        ? Math.min(1, deathElapsedSec / 0.55)
        : 0;
      const focusX = player?.segments[0] ? player.segments[0].x - half + 0.5 : smoothedHeadX;
      const focusZ = player?.segments[0] ? player.segments[0].y - half + 0.5 : smoothedHeadZ;

      // 1. Sync Snakes (with distance visibility culling for distant bots)
      const activeSnakeIds = new Set<string>();
      const base3dMs = getSnake3DSpeedBaseMs(sim.speedPreset ?? 'standard');
      radarActors.length = 0;

      for (const actor of sim.snakes) {
        activeSnakeIds.add(actor.id);
        let visual = snakeVisuals.get(actor.id);
        if (!visual) {
          visual = createSnake3DVisual(actor);
          snakeVisuals.set(actor.id, visual);
          dynamicGroup.add(visual.root);
        }
        const stepMs =
          actor.speedMs > 0 ? Math.round(base3dMs / 1.48) : base3dMs;
        const interpT =
          simActive && gameStateRef.current === 'playing' && actor.alive
            ? Math.max(0, Math.min(1, actor.moveAccumulatorMs / Math.max(1, stepMs)))
            : 1;
        visual.update(
          actor,
          gridSize,
          interpT,
          timeSec,
          dtSec,
          !actor.isBot && !actor.alive ? deathProgress : 0,
        );
        if (actor.isBot && actor.alive && actor.segments[0]) {
          const bx = actor.segments[0].x - half + 0.5;
          const bz = actor.segments[0].y - half + 0.5;
          const distSq = (bx - focusX) * (bx - focusX) + (bz - focusZ) * (bz - focusZ);
          if (distSq > CULL_DISTANCE_SQ) {
            visual.root.visible = false;
          }
        }

        const head = actor.segments[0];
        if (head) {
          const prevHead = actor.prevSegments[0] ?? head;
          const rx = prevHead.x + (head.x - prevHead.x) * interpT;
          const ry = prevHead.y + (head.y - prevHead.y) * interpT;
          radarActors.push({
            id: actor.id,
            x: rx,
            y: ry,
            color: actor.color,
            isPlayer: !actor.isBot,
            alive: actor.alive,
          });
        }
      }

      const mmCanvas = minimapCanvasPropRef.current?.current;
      if (mmCanvas) {
        const mmCssSize = 140;
        const mmDpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetPx = Math.round(mmCssSize * mmDpr);
        if (mmCanvas.width !== targetPx || mmCanvas.height !== targetPx) {
          mmCanvas.width = targetPx;
          mmCanvas.height = targetPx;
        }
        const mmCtx = mmCanvas.getContext('2d');
        if (mmCtx) {
          mmCtx.save();
          mmCtx.setTransform(mmDpr, 0, 0, mmDpr, 0, 0);
          drawCircularRadarMinimap(
            mmCtx,
            mmCssSize,
            mmDpr,
            gridSize,
            gridSize,
            radarActors,
            sim.worldCollectibles?.map((c) => ({
              id: c.id,
              x: c.floatX,
              y: c.floatY,
              entityKind: c.entityKind,
              tier: c.tier,
            })),
          );
          mmCtx.restore();
        }
      }
      for (const [id, vis] of snakeVisuals.entries()) {
        if (!activeSnakeIds.has(id)) {
          dynamicGroup.remove(vis.root);
          vis.dispose();
          snakeVisuals.delete(id);
        }
      }

      // 2. Sync Fruits (distance-culled for 160x160 SwiftShader performance)
      const activeFruitIds = new Set<number>();
      for (const f of sim.fruits) {
        activeFruitIds.add(f.id);
        const wx = f.floatX - half + 0.5;
        const wz = f.floatZ - half + 0.5;
        const dx = wx - focusX;
        const dz = wz - focusZ;
        const visible = dx * dx + dz * dz <= CULL_DISTANCE_SQ;

        let entry = fruitMeshes.get(f.id);
        if (!entry) {
          if (!visible) continue;
          const mesh = createFruit3DMesh(f.kind);
          entry = { mesh, item: f };
          fruitMeshes.set(f.id, entry);
          dynamicGroup.add(mesh);
        } else {
          entry.item = f;
        }
        entry.mesh.visible = visible;
        if (!visible) continue;
        entry.mesh.position.set(wx, 0, wz);
        const body = entry.mesh.getObjectByName('fruit-body');
        if (body) {
          body.rotation.y = timeSec * 1.15 + f.id * 0.7;
          body.position.y = Math.sin(timeSec * 3.2 + f.id) * 0.05;
        }
      }
      for (const [id, entry] of fruitMeshes.entries()) {
        if (!activeFruitIds.has(id)) {
          dynamicGroup.remove(entry.mesh);
          disposeOwnedResources(entry.mesh);
          fruitMeshes.delete(id);
        }
      }

      // 3. Sync Power-Ups
      const activePowerIds = new Set<number>();
      for (const p of sim.powerUps) {
        activePowerIds.add(p.id);
        let entry = powerUpMeshes.get(p.id);
        if (!entry) {
          const mesh = createPowerUp3DMesh(p.kind);
          entry = { mesh, item: p };
          powerUpMeshes.set(p.id, entry);
          dynamicGroup.add(mesh);
        } else {
          entry.item = p;
        }
        const wx = p.x - half + 0.5;
        const wz = p.z - half + 0.5;
        const distSq = (wx - focusX) * (wx - focusX) + (wz - focusZ) * (wz - focusZ);
        entry.mesh.visible = distSq <= CULL_DISTANCE_SQ;
        if (!entry.mesh.visible) continue;
        entry.mesh.position.set(wx, 0, wz);
        const icon = entry.mesh.getObjectByName('powerup-icon');
        if (icon) {
          icon.rotation.y = timeSec * 2.1 + p.id;
          icon.position.y = Math.sin(timeSec * 3.6 + p.id) * 0.08;
        }
      }
      for (const [id, entry] of powerUpMeshes.entries()) {
        if (!activePowerIds.has(id)) {
          dynamicGroup.remove(entry.mesh);
          disposeOwnedResources(entry.mesh);
          powerUpMeshes.delete(id);
        }
      }

      // 4. Sync World Chests & Mystery Boxes
      const activeCollectibleIds = new Set<string>();
      for (const item of sim.worldCollectibles ?? []) {
        activeCollectibleIds.add(item.id);
        let entry = collectibleMeshes.get(item.id);
        if (!entry) {
          const mesh = createWorldCollectible3DMesh(item.entityKind, item.tier);
          entry = { mesh, item };
          collectibleMeshes.set(item.id, entry);
          dynamicGroup.add(mesh);
        } else {
          entry.item = item;
        }
        const wx = item.floatX - half + 0.5;
        const wz = item.floatY - half + 0.5;
        const distSq = (wx - focusX) * (wx - focusX) + (wz - focusZ) * (wz - focusZ);
        entry.mesh.visible = distSq <= CULL_DISTANCE_SQ;
        if (!entry.mesh.visible) continue;
        entry.mesh.position.set(wx, 0, wz);
        const body = entry.mesh.getObjectByName('collectible-body');
        if (body) {
          body.rotation.y = timeSec * 1.45;
          body.position.y = Math.sin(timeSec * 3.4) * 0.07;
        }
      }
      for (const [id, entry] of collectibleMeshes.entries()) {
        if (!activeCollectibleIds.has(id)) {
          dynamicGroup.remove(entry.mesh);
          disposeOwnedResources(entry.mesh);
          collectibleMeshes.delete(id);
        }
      }

      // 5. Crisp Open World Follow Camera (no multi-block lag; decoupled from steering)
      if (player && player.segments[0]) {
        const hCurr = player.segments[0];
        const hPrev = player.prevSegments[0] ?? hCurr;
        const base3dMs = getSnake3DSpeedBaseMs(sim.speedPreset ?? 'standard');
        const stepMs =
          player.speedMs > 0 ? Math.round(base3dMs / 1.48) : base3dMs;
        const pt =
          simActive && gameStateRef.current === 'playing' && player.alive
            ? Math.max(0, Math.min(1, player.moveAccumulatorMs / Math.max(1, stepMs)))
            : 1;
        const gx = hPrev.x + (hCurr.x - hPrev.x) * pt;
        const gz = hPrev.y + (hCurr.y - hPrev.y) * pt;
        const desiredWorldX = gx - half + 0.5;
        const desiredWorldZ = gz - half + 0.5;

        const { yawAlpha } = computeSnake3DCameraSmoothingAlphas(dtSec);

        // Lock camera follow origin to interpolated snake head to eliminate rubber-band jitter
        smoothedHeadX = desiredWorldX;
        smoothedHeadZ = desiredWorldZ;

        const targetYaw =
          typeof player.headYaw === 'number' && Number.isFinite(player.headYaw)
            ? player.headYaw
            : directionToYaw(player.direction);
        if (!simActive) {
          camYaw = targetYaw;
        } else {
          const deltaYaw = Math.atan2(
            Math.sin(targetYaw - camYaw),
            Math.cos(targetYaw - camYaw),
          );
          camYaw += Math.abs(deltaYaw) < 0.002 ? deltaYaw : deltaYaw * yawAlpha;
        }
      }

      const pose = computeSnake3DCameraPose({
        headWorldX: smoothedHeadX,
        headWorldZ: smoothedHeadZ,
        camYaw,
        introPhase: sim.introPhase,
        introElapsedMs: sim.introElapsedMs,
      });

      if (Math.abs(camera.fov - pose.fov) > 0.02) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
      camera.position.set(pose.posX, pose.posY, pose.posZ);
      camLookTarget.set(pose.targetX, pose.targetY, pose.targetZ);
      camera.lookAt(camLookTarget);

      // Keep directional key light centered near the player for crisp local shadows on GPU
      keyLight.position.set(smoothedHeadX + 18, 36, smoothedHeadZ + 16);
      keyLight.target.position.set(smoothedHeadX, 0, smoothedHeadZ);
      keyLight.target.updateMatrixWorld();
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dtSec = Math.max(0.001, Math.min(0.05, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      const timeSec = nowMs / 1000;

      arena.update(timeSec);
      if (simStateRef.current) {
        syncSceneToSim(simStateRef.current, dtSec, timeSec);
      }

      renderer.render(scene, camera);

      if (
        gameStateRef.current === 'playing' ||
        gameStateRef.current === 'dying'
      ) {
        afterDraw(() => tick(performance.now()));
      } else {
        loopRunning = false;
      }
    };

    resumeLoopRef.current = () => {
      if (disposed || loopRunning) return;
      loopRunning = true;
      lastTimeMs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      resumeLoopRef.current?.();
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(container);

    resumeLoopRef.current();

    return () => {
      disposed = true;
      loopRunning = false;
      resumeLoopRef.current = null;
      rebuildArenaRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(pollTimerId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      snakeVisuals.forEach((v) => v.dispose());
      snakeVisuals.clear();
      fruitMeshes.forEach((e) => disposeOwnedResources(e.mesh));
      fruitMeshes.clear();
      powerUpMeshes.forEach((e) => disposeOwnedResources(e.mesh));
      powerUpMeshes.clear();
      collectibleMeshes.forEach((e) => disposeOwnedResources(e.mesh));
      collectibleMeshes.clear();

      arena.dispose();
      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [simStateRef]);

  const outerBg = getBackgroundById(backgroundId).baseColor;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden"
      style={{ backgroundColor: outerBg }}
      data-testid="snake3d-stage"
    >
      <div ref={mountRef} className="h-full w-full" />
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 text-white">
          <div className="rounded-xl border border-white/15 bg-[#0E121B] px-6 py-4 text-center">
            <p className="font-mono text-xs uppercase tracking-wider text-amber-300">
              WebGL context paused — restoring 3D arena...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
