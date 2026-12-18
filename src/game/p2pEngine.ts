import {
  directionVector,
  FIXED_GRID_COLS,
  FIXED_GRID_ROWS,
  isOppositeDirection,
  spawnFood,
  wrapCoord,
} from './engine';
import { getNaturalFoodSpec, pickBalancedFoodType } from './foods';
import {
  clampMaxPlayers,
  DEFAULT_P2P_ROUND_SECONDS,
  MAX_P2P_PLAYERS,
  normalizeP2PRoundSeconds,
  normalizeRoomCode,
  P2P_RESPAWN_DELAY_MS,
  P2P_SIM_TICK_MS,
  P2P_SPAWN_SHIELD_MS,
  sanitizePlayerName,
  sanitizeRoomName,
  type P2PCompactDir,
  type P2PCompactFoodTuple,
  type P2PCompactPowerUpTuple,
  type P2PCompactSnakeWire,
  type P2PCompactWireSnapshot,
  type P2PFoodSnapshot,
  type P2PGameSnapshot,
  type P2PJoinRejectionReason,
  type P2PLobbyPlayer,
  type P2PLobbySnapshot,
  type P2PPowerUpSnapshot,
  type P2PRoundEvent,
  type P2PSnakeSnapshot,
} from './p2pProtocol';
import {
  decaySnakeEffectTimers,
  grantPowerUpEffect,
  isSnakeProtected,
  POWERUP_INITIAL_SPAWN_DELAY_MS,
  stepArenaPowerUpProps,
  stepMagneticPullForSharedFoods,
} from './powerups';
import { DEFAULT_SKIN_ID, getSkinById } from './skins';
import type {
  BotMatchSnake,
  BotMatchState,
  Direction,
  GridPoint,
  PowerUpProp,
  SharedFoodItem,
} from './types';

export const P2P_ARENA_COLS = FIXED_GRID_COLS;
export const P2P_ARENA_ROWS = FIXED_GRID_ROWS;

export interface HostRoomState {
  roomCode: string;
  roomName: string;
  password: string;
  maxPlayers: number;
  roundSeconds: number;
  hostId: string;
  phase: 'lobby' | 'playing' | 'ended';
  players: P2PLobbyPlayer[];
  lobbySeq: number;
}

export interface HostJoinValidationResult {
  ok: boolean;
  reason?: P2PJoinRejectionReason;
  message?: string;
  assignedName?: string;
}

export function createHostRoomState(params: {
  roomCode: string;
  roomName: string;
  password?: string;
  maxPlayers?: number;
  roundSeconds?: number;
  hostId: string;
  hostName: string;
  hostSkinId: string;
  now?: number;
}): HostRoomState {
  const now = params.now ?? Date.now();
  const hostName = sanitizePlayerName(params.hostName, 'Host');
  const roomName = sanitizeRoomName(params.roomName, `${hostName}'s Room`);
  return {
    roomCode: normalizeRoomCode(params.roomCode),
    roomName,
    password: (params.password ?? '').trim(),
    maxPlayers: clampMaxPlayers(params.maxPlayers ?? MAX_P2P_PLAYERS),
    roundSeconds: normalizeP2PRoundSeconds(params.roundSeconds),
    hostId: params.hostId,
    phase: 'lobby',
    players: [
      {
        id: params.hostId,
        name: hostName,
        skinId: getSkinById(params.hostSkinId).id,
        isHost: true,
        connected: true,
        joinedAt: now,
        pingMs: 0,
      },
    ],
    lobbySeq: 1,
  };
}

export function deduplicatePlayerName(
  desiredName: string,
  existingPlayers: readonly P2PLobbyPlayer[],
  excludePlayerId?: string,
): string {
  const base = sanitizePlayerName(desiredName, 'Player');
  const existingNames = new Set(
    existingPlayers
      .filter((p) => p.id !== excludePlayerId)
      .map((p) => p.name.toLowerCase()),
  );
  if (!existingNames.has(base.toLowerCase())) {
    return base;
  }
  for (let suffix = 2; suffix <= 99; suffix++) {
    const candidate = `${base.slice(0, 14)} #${suffix}`;
    if (!existingNames.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return `${base.slice(0, 12)}-${Math.floor(Math.random() * 900 + 100)}`;
}

export function validateHostJoinRequest(
  room: HostRoomState,
  req: {
    clientId: string;
    username: string;
    roomCode: string;
    password: string;
  },
): HostJoinValidationResult {
  if (normalizeRoomCode(req.roomCode) !== room.roomCode) {
    return {
      ok: false,
      reason: 'invalid_request',
      message: 'Room code does not match this host room.',
    };
  }

  if (room.password.length > 0 && req.password !== room.password) {
    return {
      ok: false,
      reason: 'wrong_password',
      message: 'Wrong password for this room.',
    };
  }

  const alreadyExists = room.players.some((p) => p.id === req.clientId);
  if (alreadyExists) {
    return {
      ok: false,
      reason: 'duplicate_player',
      message: 'This player session is already connected to the room.',
    };
  }

  if (room.players.length >= room.maxPlayers) {
    return {
      ok: false,
      reason: 'room_full',
      message: `Room is full (${room.players.length}/${room.maxPlayers} players).`,
    };
  }

  const assignedName = deduplicatePlayerName(req.username, room.players);
  return {
    ok: true,
    assignedName,
  };
}

export function addPlayerToHostRoom(
  room: HostRoomState,
  player: {
    clientId: string;
    username: string;
    skinId: string;
    now?: number;
  },
): HostRoomState {
  const assignedName = deduplicatePlayerName(player.username, room.players);
  const nextPlayer: P2PLobbyPlayer = {
    id: player.clientId,
    name: assignedName,
    skinId: getSkinById(player.skinId || DEFAULT_SKIN_ID).id,
    isHost: false,
    connected: true,
    joinedAt: player.now ?? Date.now(),
    pingMs: null,
  };
  return {
    ...room,
    players: [...room.players, nextPlayer],
    lobbySeq: room.lobbySeq + 1,
  };
}

export function removePlayerFromHostRoom(
  room: HostRoomState,
  playerId: string,
): HostRoomState {
  if (playerId === room.hostId) return room;
  const filtered = room.players.filter((p) => p.id !== playerId);
  if (filtered.length === room.players.length) return room;
  return {
    ...room,
    players: filtered,
    lobbySeq: room.lobbySeq + 1,
  };
}

export function renameHostRoom(
  room: HostRoomState,
  nextName: string,
): HostRoomState {
  const sanitized = sanitizeRoomName(nextName, room.roomName);
  if (sanitized === room.roomName) return room;
  return {
    ...room,
    roomName: sanitized,
    lobbySeq: room.lobbySeq + 1,
  };
}

export function toLobbySnapshot(room: HostRoomState): P2PLobbySnapshot {
  const hostPlayer = room.players.find((p) => p.isHost) ?? room.players[0];
  return {
    room: {
      roomCode: room.roomCode,
      roomName: room.roomName,
      hasPassword: room.password.length > 0,
      maxPlayers: room.maxPlayers,
      roundSeconds: room.roundSeconds,
    },
    hostId: room.hostId,
    hostName: hostPlayer?.name ?? 'Host',
    phase: room.phase,
    players: room.players.map((p) => ({ ...p })),
    seq: room.lobbySeq,
  };
}

export interface P2PSnakeInternal {
  id: string;
  name: string;
  skinId: string;
  isHost: boolean;
  connected: boolean;
  segments: GridPoint[];
  prevSegments: GridPoint[];
  direction: Direction;
  directionQueue: Direction[];
  lastAppliedInputSeq: number;
  score: number;
  kills: number;
  deaths: number;
  pendingGrowth: number;
  alive: boolean;
  respawnTimerMs: number;
  magnetRemainingMs: number;
  shieldRemainingMs: number;
  speedRemainingMs: number;
  ratSpeedRemainingMs: number;
  ratProtectionRemainingMs: number;
}

export interface P2PGameState {
  tick: number;
  seq: number;
  tickIntervalMs: number;
  tickAccumulatorMs: number;
  cols: number;
  rows: number;
  status: 'playing' | 'ended';
  isUnlimited: boolean;
  elapsedMs: number;
  remainingMs: number;
  winnerId: string | null;
  winnerName: string | null;
  isTie: boolean;
  snakes: P2PSnakeInternal[];
  foods: SharedFoodItem[];
  nextFoodId: number;
  powerUps: PowerUpProp[];
  nextPowerUpId: number;
  powerUpSpawnTimerMs: number;
  shieldSpawnTimerMs: number;
  lastShieldSpawnPoint: GridPoint | null;
  lastEvents: P2PRoundEvent[];
}

const SPAWN_ANCHORS: readonly { fx: number; fy: number; dir: Direction }[] = [
  { fx: 0.2, fy: 0.25, dir: 'RIGHT' },
  { fx: 0.8, fy: 0.75, dir: 'LEFT' },
  { fx: 0.8, fy: 0.25, dir: 'LEFT' },
  { fx: 0.2, fy: 0.75, dir: 'RIGHT' },
  { fx: 0.5, fy: 0.2, dir: 'DOWN' },
  { fx: 0.5, fy: 0.8, dir: 'UP' },
  { fx: 0.35, fy: 0.5, dir: 'RIGHT' },
  { fx: 0.65, fy: 0.5, dir: 'LEFT' },
  { fx: 0.35, fy: 0.16, dir: 'DOWN' },
  { fx: 0.65, fy: 0.84, dir: 'UP' },
];

function buildSegments(x: number, y: number, dir: Direction, cols: number, rows: number, length = 4): GridPoint[] {
  const vec = directionVector(dir);
  const out: GridPoint[] = [];
  for (let i = 0; i < length; i++) {
    out.push({
      x: wrapCoord(x - vec.x * i, cols),
      y: wrapCoord(y - vec.y * i, rows),
    });
  }
  return out;
}

function findSafeSpawn(
  cols: number,
  rows: number,
  occupiedCells: Set<string>,
  preferredIdx: number,
  rng: () => number,
): { segments: GridPoint[]; direction: Direction } {
  const anchor = SPAWN_ANCHORS[preferredIdx % SPAWN_ANCHORS.length];
  const prefX = Math.floor(cols * anchor.fx);
  const prefY = Math.floor(rows * anchor.fy);

  const isValidPlacement = (segs: GridPoint[], dir: Direction): boolean => {
    for (const s of segs) {
      if (occupiedCells.has(`${s.x},${s.y}`)) return false;
    }
    const v = directionVector(dir);
    for (let step = 1; step <= 2; step++) {
      const ax = wrapCoord(segs[0].x + v.x * step, cols);
      const ay = wrapCoord(segs[0].y + v.y * step, rows);
      if (occupiedCells.has(`${ax},${ay}`)) return false;
    }
    return true;
  };

  const prefSegs = buildSegments(prefX, prefY, anchor.dir, cols, rows);
  if (isValidPlacement(prefSegs, anchor.dir)) {
    for (const s of prefSegs) occupiedCells.add(`${s.x},${s.y}`);
    return { segments: prefSegs, direction: anchor.dir };
  }

  const dirs: Direction[] = ['RIGHT', 'LEFT', 'DOWN', 'UP'];
  for (let attempt = 0; attempt < 80; attempt++) {
    const cx = Math.floor(rng() * cols);
    const cy = Math.floor(rng() * rows);
    const d = dirs[attempt % dirs.length];
    const cand = buildSegments(cx, cy, d, cols, rows);
    if (isValidPlacement(cand, d)) {
      for (const s of cand) occupiedCells.add(`${s.x},${s.y}`);
      return { segments: cand, direction: d };
    }
  }

  for (let cy = 0; cy < rows; cy += 2) {
    for (let cx = 0; cx < cols; cx += 2) {
      for (const d of dirs) {
        const cand = buildSegments(cx, cy, d, cols, rows);
        if (isValidPlacement(cand, d)) {
          for (const s of cand) occupiedCells.add(`${s.x},${s.y}`);
          return { segments: cand, direction: d };
        }
      }
    }
  }

  for (const s of prefSegs) occupiedCells.add(`${s.x},${s.y}`);
  return { segments: prefSegs, direction: anchor.dir };
}

function collectOccupiedPoints(
  snakes: readonly P2PSnakeInternal[],
  foods: readonly SharedFoodItem[],
  powerUps: readonly PowerUpProp[] = [],
): GridPoint[] {
  const out: GridPoint[] = [];
  for (const s of snakes) {
    if (!s.alive) continue;
    for (const seg of s.segments) out.push(seg);
  }
  for (const f of foods) out.push({ x: f.x, y: f.y });
  for (const p of powerUps) out.push({ x: p.x, y: p.y });
  return out;
}

export function createInitialP2PGameState(
  players: readonly P2PLobbyPlayer[],
  options: {
    cols?: number;
    rows?: number;
    roundSeconds?: number;
    tickIntervalMs?: number;
    initialSeq?: number;
  } = {},
  rng: () => number = Math.random,
): P2PGameState {
  const cols = Math.max(20, options.cols ?? P2P_ARENA_COLS);
  const rows = Math.max(16, options.rows ?? P2P_ARENA_ROWS);
  const requestedRound = options.roundSeconds ?? DEFAULT_P2P_ROUND_SECONDS;
  const isUnlimited = requestedRound === 0;
  const roundSeconds = isUnlimited ? 0 : Math.max(10, requestedRound);
  const tickIntervalMs = Math.max(60, options.tickIntervalMs ?? P2P_SIM_TICK_MS);
  const initialSeq = Math.max(1, options.initialSeq ?? 1);

  const occupiedCells = new Set<string>();
  const snakes: P2PSnakeInternal[] = players.slice(0, MAX_P2P_PLAYERS).map((p, idx) => {
    const placed = findSafeSpawn(cols, rows, occupiedCells, idx, rng);
    return {
      id: p.id,
      name: p.name,
      skinId: getSkinById(p.skinId).id,
      isHost: p.isHost,
      connected: p.connected,
      segments: placed.segments,
      prevSegments: placed.segments.map((pt) => ({ ...pt })),
      direction: placed.direction,
      directionQueue: [],
      lastAppliedInputSeq: 0,
      score: 0,
      kills: 0,
      deaths: 0,
      pendingGrowth: 0,
      alive: true,
      respawnTimerMs: 0,
      magnetRemainingMs: 0,
      shieldRemainingMs: P2P_SPAWN_SHIELD_MS,
      speedRemainingMs: 0,
      ratSpeedRemainingMs: 0,
      ratProtectionRemainingMs: 0,
    };
  });

  const targetFoodCount = Math.max(4, Math.min(12, snakes.length + 3));
  const foods: SharedFoodItem[] = [];
  let nextFoodId = 1;
  for (let i = 0; i < targetFoodCount; i++) {
    const occupied = collectOccupiedPoints(snakes, foods);
    const pt = spawnFood(cols, rows, occupied, rng);
    if (pt) {
      const spec = pickBalancedFoodType(
        foods.map((f) => f.foodKind),
        rng,
      );
      foods.push({
        id: nextFoodId++,
        x: pt.x,
        y: pt.y,
        floatX: pt.x,
        floatY: pt.y,
        pulledBySnakeId: null,
        foodKind: spec.id,
        color: spec.color,
        highlightColor: spec.highlightColor,
      });
    }
  }

  return {
    tick: 0,
    seq: initialSeq,
    tickIntervalMs,
    tickAccumulatorMs: 0,
    cols,
    rows,
    status: 'playing',
    isUnlimited,
    elapsedMs: 0,
    remainingMs: isUnlimited ? 0 : roundSeconds * 1000,
    winnerId: null,
    winnerName: null,
    isTie: false,
    snakes,
    foods,
    nextFoodId,
    powerUps: [],
    nextPowerUpId: 1,
    powerUpSpawnTimerMs: POWERUP_INITIAL_SPAWN_DELAY_MS,
    shieldSpawnTimerMs: 12_000,
    lastShieldSpawnPoint: null,
    lastEvents: [],
  };
}

/**
 * Host-authoritative input validation:
 * - Rejects stale/duplicate sequence numbers
 * - Ignores dead snakes or non-playing rounds
 * - Rejects immediate 180-degree self-reversal
 * - Caps direction queue to prevent spam buffering
 */
export function enqueueP2PPlayerDirection(
  state: P2PGameState,
  playerId: string,
  nextDir: Direction,
  inputSeq: number,
): P2PGameState {
  if (state.status !== 'playing') return state;
  const idx = state.snakes.findIndex((s) => s.id === playerId);
  if (idx < 0) return state;
  const snake = state.snakes[idx];
  if (!snake.alive || !snake.connected) return state;
  if (inputSeq <= snake.lastAppliedInputSeq) return state;

  const lastScheduled =
    snake.directionQueue.length > 0
      ? snake.directionQueue[snake.directionQueue.length - 1]
      : snake.direction;

  if (nextDir === lastScheduled || isOppositeDirection(nextDir, lastScheduled)) {
    // Still mark inputSeq monotonic so old packets aren't re-evaluated
    const nextSnakes = state.snakes.map((s, i) =>
      i === idx ? { ...s, lastAppliedInputSeq: inputSeq } : s,
    );
    return { ...state, snakes: nextSnakes };
  }

  if (snake.directionQueue.length >= 3) {
    return state;
  }

  const nextSnakes = state.snakes.map((s, i) =>
    i === idx
      ? {
          ...s,
          directionQueue: [...s.directionQueue, nextDir],
          lastAppliedInputSeq: inputSeq,
        }
      : s,
  );
  return { ...state, snakes: nextSnakes };
}

export function disconnectP2PPlayer(
  state: P2PGameState,
  playerId: string,
): P2PGameState {
  const idx = state.snakes.findIndex((s) => s.id === playerId);
  if (idx < 0) return state;
  const nextSnakes = state.snakes.map((s, i) =>
    i === idx
      ? {
          ...s,
          connected: false,
          alive: false,
          respawnTimerMs: 0,
        }
      : s,
  );
  return {
    ...state,
    seq: state.seq + 1,
    snakes: nextSnakes,
  };
}

export function addLateJoinPlayerToP2PGame(
  state: P2PGameState,
  player: P2PLobbyPlayer,
  rng: () => number = Math.random,
): P2PGameState {
  if (state.snakes.some((s) => s.id === player.id)) return state;
  if (state.snakes.length >= MAX_P2P_PLAYERS) return state;

  const occupied = new Set<string>();
  for (const s of state.snakes) {
    if (!s.alive) continue;
    for (const seg of s.segments) occupied.add(`${seg.x},${seg.y}`);
  }
  const placed = findSafeSpawn(
    state.cols,
    state.rows,
    occupied,
    state.snakes.length,
    rng,
  );
  const newSnake: P2PSnakeInternal = {
    id: player.id,
    name: player.name,
    skinId: getSkinById(player.skinId).id,
    isHost: player.isHost,
    connected: true,
    segments: placed.segments,
    prevSegments: placed.segments.map((pt) => ({ ...pt })),
    direction: placed.direction,
    directionQueue: [],
    lastAppliedInputSeq: 0,
    score: 0,
    kills: 0,
    deaths: 0,
    pendingGrowth: 0,
    alive: true,
    respawnTimerMs: 0,
    magnetRemainingMs: 0,
    shieldRemainingMs: P2P_SPAWN_SHIELD_MS,
    speedRemainingMs: 0,
    ratSpeedRemainingMs: 0,
    ratProtectionRemainingMs: 0,
  };
  return {
    ...state,
    seq: state.seq + 1,
    snakes: [...state.snakes, newSnake],
  };
}

export function resolveP2PWinner(
  snakes: readonly P2PSnakeInternal[],
): { winnerId: string | null; winnerName: string | null; isTie: boolean } {
  const candidates = snakes.filter((s) => s.connected);
  const pool = candidates.length > 0 ? candidates : snakes;
  if (pool.length === 0) {
    return { winnerId: null, winnerName: null, isTie: false };
  }
  const sorted = [...pool].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.kills !== a.kills) return b.kills - a.kills;
    if (a.deaths !== b.deaths) return a.deaths - b.deaths;
    return b.segments.length - a.segments.length;
  });
  const top = sorted[0];
  const second = sorted[1];
  const isTie =
    Boolean(second) &&
    second.score === top.score &&
    second.kills === top.kills &&
    second.deaths === top.deaths;
  return {
    winnerId: isTie ? null : top.id,
    winnerName: isTie ? 'Draw' : top.name,
    isTie,
  };
}

function stepSingleSimulationTick(
  state: P2PGameState,
  rng: () => number,
): { state: P2PGameState; events: P2PRoundEvent[] } {
  const { cols, rows, snakes, foods, powerUps } = state;
  const events: P2PRoundEvent[] = [];

  const nextDirections: Direction[] = snakes.map((s) => {
    if (!s.alive) return s.direction;
    if (s.directionQueue.length > 0) {
      const candidate = s.directionQueue[0];
      if (!isOppositeDirection(candidate, s.direction)) {
        return candidate;
      }
    }
    return s.direction;
  });

  const nextHeads: (GridPoint | null)[] = snakes.map((s, idx) => {
    if (!s.alive) return null;
    const vec = directionVector(nextDirections[idx]);
    return {
      x: wrapCoord(s.segments[0].x + vec.x, cols),
      y: wrapCoord(s.segments[0].y + vec.y, rows),
    };
  });

  const targetFoodIndex: number[] = snakes.map((s, idx) => {
    const nh = nextHeads[idx];
    if (!s.alive || !nh) return -1;
    return foods.findIndex((f) => f.x === nh.x && f.y === nh.y);
  });

  const targetPowerUpIndex: number[] = snakes.map((s, idx) => {
    const nh = nextHeads[idx];
    if (!s.alive || !nh) return -1;
    return powerUps.findIndex((p) => p.x === nh.x && p.y === nh.y);
  });

  const willGrow = snakes.map(
    (s, idx) => s.alive && (s.pendingGrowth + (targetFoodIndex[idx] >= 0 ? 1 : 0) > 0),
  );

  const deadFlags = snakes.map((s) => !s.alive);
  const killerByVictim = snakes.map(() => -1);

  for (let i = 0; i < snakes.length; i++) {
    const s = snakes[i];
    const nh = nextHeads[i];
    if (!s.alive || !nh) continue;

    const iProtected = isSnakeProtected(s);

    // Head-to-head
    for (let j = i + 1; j < snakes.length; j++) {
      const other = snakes[j];
      const otherNh = nextHeads[j];
      if (!other.alive || !otherNh) continue;

      const sameTarget = otherNh.x === nh.x && otherNh.y === nh.y;
      const headSwap =
        nh.x === other.segments[0].x &&
        nh.y === other.segments[0].y &&
        otherNh.x === s.segments[0].x &&
        otherNh.y === s.segments[0].y;

      if (sameTarget || headSwap) {
        const jProtected = isSnakeProtected(other);
        if (!iProtected && !jProtected) {
          deadFlags[i] = true;
          deadFlags[j] = true;
        } else if (iProtected && !jProtected) {
          deadFlags[j] = true;
          killerByVictim[j] = i;
        } else if (!iProtected && jProtected) {
          deadFlags[i] = true;
          killerByVictim[i] = j;
        }
      }
    }

    if (deadFlags[i] || iProtected) continue;

    // Self & body collision
    for (let j = 0; j < snakes.length; j++) {
      const target = snakes[j];
      if (!target.alive) continue;
      const tailStays = willGrow[j];
      const limit = tailStays
        ? target.segments.length
        : Math.max(0, target.segments.length - 1);
      for (let segIdx = 0; segIdx < limit; segIdx++) {
        if (j === i && segIdx === 0) continue;
        const seg = target.segments[segIdx];
        if (seg.x === nh.x && seg.y === nh.y) {
          deadFlags[i] = true;
          killerByVictim[i] = j === i ? -1 : j;
          break;
        }
      }
      if (deadFlags[i]) break;
    }
  }

  const killCredits = new Array<number>(snakes.length).fill(0);
  const killScoreBonus = new Array<number>(snakes.length).fill(0);

  for (let i = 0; i < snakes.length; i++) {
    const wasAlive = snakes[i].alive;
    if (!wasAlive || !deadFlags[i]) continue;
    const killerIdx = killerByVictim[i];
    const validKiller =
      killerIdx >= 0 &&
      killerIdx !== i &&
      snakes[killerIdx].alive &&
      !deadFlags[killerIdx];

    if (validKiller) {
      killCredits[killerIdx] += 1;
      killScoreBonus[killerIdx] += 5;
    }

    const headPt = snakes[i].segments[0] ?? { x: 0, y: 0 };
    events.push({
      type: 'kill',
      playerId: snakes[i].id,
      killerId: validKiller ? snakes[killerIdx].id : null,
      x: headPt.x,
      y: headPt.y,
      color: getSkinById(snakes[i].skinId).accentColor,
    });
  }

  const eatenFoodIndices = new Set<number>();
  const pickedPowerUpIndices = new Set<number>();

  const updatedSnakes: P2PSnakeInternal[] = snakes.map((snake, idx) => {
    if (!snake.alive) return snake;
    const remainingQueue =
      snake.directionQueue.length > 0 ? snake.directionQueue.slice(1) : [];

    if (deadFlags[idx]) {
      return {
        ...snake,
        direction: nextDirections[idx],
        directionQueue: remainingQueue,
        alive: false,
        deaths: snake.deaths + 1,
        respawnTimerMs: snake.connected ? P2P_RESPAWN_DELAY_MS : 0,
      };
    }

    const nh = nextHeads[idx]!;
    const fIdx = targetFoodIndex[idx];
    const ate = fIdx >= 0 && !eatenFoodIndices.has(fIdx);
    if (ate) {
      eatenFoodIndices.add(fIdx);
      events.push({
        type: 'eat',
        playerId: snake.id,
        x: nh.x,
        y: nh.y,
        color: foods[fIdx].color,
        foodKind: foods[fIdx].foodKind,
      });
    }

    const pIdx = targetPowerUpIndex[idx];
    const pickedProp =
      pIdx >= 0 && !pickedPowerUpIndices.has(pIdx) ? powerUps[pIdx] : null;
    if (pickedProp) {
      pickedPowerUpIndices.add(pIdx);
      events.push({
        type: 'powerup',
        playerId: snake.id,
        x: pickedProp.x,
        y: pickedProp.y,
        powerUpKind: pickedProp.kind,
      });
    }

    const totalGrowth = snake.pendingGrowth + (ate ? 1 : 0);
    const grew = totalGrowth > 0;
    const nextSegments: GridPoint[] = [nh];
    const copyCount = grew ? snake.segments.length : snake.segments.length - 1;
    for (let k = 0; k < copyCount; k++) {
      nextSegments.push(snake.segments[k]);
    }

    const prevSegments = snake.segments.slice();
    if (grew) {
      prevSegments.push(snake.segments[snake.segments.length - 1]);
    }

    let updated: P2PSnakeInternal = {
      ...snake,
      segments: nextSegments,
      prevSegments,
      direction: nextDirections[idx],
      directionQueue: remainingQueue,
      score:
        snake.score +
        (ate ? 1 : 0) +
        (pickedProp?.kind === 'speed' ? 3 : 0) +
        killScoreBonus[idx],
      kills: snake.kills + killCredits[idx],
      pendingGrowth: Math.max(0, totalGrowth - (grew ? 1 : 0)),
    };

    if (pickedProp) {
      updated = grantPowerUpEffect(updated, pickedProp.kind);
    }
    return updated;
  });

  const remainingPowerUps = powerUps.filter(
    (_, idx) => !pickedPowerUpIndices.has(idx),
  );
  const updatedFoods: SharedFoodItem[] = foods.filter(
    (_, idx) => !eatenFoodIndices.has(idx),
  );
  let nextFoodId = state.nextFoodId;

  for (const eatenIdx of eatenFoodIndices) {
    const oldFood = foods[eatenIdx];
    const occupied = collectOccupiedPoints(
      updatedSnakes,
      updatedFoods,
      remainingPowerUps,
    );
    const pt = spawnFood(cols, rows, occupied, rng);
    if (pt) {
      const spec = pickBalancedFoodType(
        [oldFood.foodKind, ...updatedFoods.slice(-3).map((f) => f.foodKind)],
        rng,
      );
      updatedFoods.push({
        id: nextFoodId++,
        x: pt.x,
        y: pt.y,
        floatX: pt.x,
        floatY: pt.y,
        pulledBySnakeId: null,
        foodKind: spec.id,
        color: spec.color,
        highlightColor: spec.highlightColor,
      });
    }
  }

  return {
    state: {
      ...state,
      tick: state.tick + 1,
      snakes: updatedSnakes,
      foods: updatedFoods,
      nextFoodId,
      powerUps: remainingPowerUps,
    },
    events,
  };
}

export function advanceP2PGameState(
  state: P2PGameState,
  dtMs: number,
  rng: () => number = Math.random,
): { state: P2PGameState; stepped: boolean; events: P2PRoundEvent[] } {
  if (state.status !== 'playing' || dtMs <= 0) {
    return { state, stepped: false, events: [] };
  }

  const events: P2PRoundEvent[] = [];
  const nextElapsedMs = state.elapsedMs + dtMs;
  const nextRemainingMs = state.isUnlimited
    ? 0
    : Math.max(0, state.remainingMs - dtMs);

  // 1. Decay timers and handle respawns for connected dead snakes
  const occupiedCells = new Set<string>();
  for (const s of state.snakes) {
    if (!s.alive) continue;
    for (const seg of s.segments) occupiedCells.add(`${seg.x},${seg.y}`);
  }

  let snakes = state.snakes.map((s, idx) => {
    if (!s.alive) {
      if (!s.connected || s.respawnTimerMs <= 0) return s;
      const nextRespawn = s.respawnTimerMs - dtMs;
      if (nextRespawn <= 0) {
        const placed = findSafeSpawn(
          state.cols,
          state.rows,
          occupiedCells,
          idx,
          rng,
        );
        events.push({
          type: 'respawn',
          playerId: s.id,
          x: placed.segments[0].x,
          y: placed.segments[0].y,
          color: getSkinById(s.skinId).primaryColor,
        });
        return {
          ...s,
          segments: placed.segments,
          prevSegments: placed.segments.map((pt) => ({ ...pt })),
          direction: placed.direction,
          directionQueue: [],
          pendingGrowth: 0,
          alive: true,
          respawnTimerMs: 0,
          magnetRemainingMs: 0,
          shieldRemainingMs: P2P_SPAWN_SHIELD_MS,
          speedRemainingMs: 0,
          ratSpeedRemainingMs: 0,
          ratProtectionRemainingMs: 0,
        };
      }
      return {
        ...s,
        respawnTimerMs: nextRespawn,
      };
    }
    return decaySnakeEffectTimers(s, dtMs);
  });

  // 2. Step power-up props cleanly
  const occupiedForProps = collectOccupiedPoints(snakes, state.foods);
  const snakeHeads = snakes
    .filter((s) => s.alive && s.segments.length > 0)
    .map((s) => s.segments[0]);
  const anyShield = snakes.some((s) => s.alive && s.shieldRemainingMs > 0);
  const powerUpStep = stepArenaPowerUpProps({
    cols: state.cols,
    rows: state.rows,
    dtMs,
    powerUps: state.powerUps,
    nextPowerUpId: state.nextPowerUpId,
    powerUpSpawnTimerMs: state.powerUpSpawnTimerMs,
    shieldSpawnTimerMs: state.shieldSpawnTimerMs,
    lastShieldSpawnPoint: state.lastShieldSpawnPoint,
    anySnakeHasActiveShield: anyShield,
    normalFoodsCollected: 12,
    occupied: occupiedForProps,
    snakeHeads,
    rng,
  });

  let workingFoods = state.foods;
  let workingNextFoodId = state.nextFoodId;

  // 3. Magnetic pull for snakes with active Magnet power-up
  const magnetCollectors = snakes
    .filter((s) => s.alive && s.segments.length > 0 && s.magnetRemainingMs > 0)
    .map((s) => ({
      id: s.id,
      head: s.segments[0],
      magnetRemainingMs: s.magnetRemainingMs,
    }));

  if (magnetCollectors.length > 0 || workingFoods.some((f) => f.pulledBySnakeId)) {
    const pullRes = stepMagneticPullForSharedFoods(
      workingFoods,
      magnetCollectors,
      state.cols,
      state.rows,
      dtMs,
    );
    workingFoods = pullRes.foods;

    if (pullRes.collectedBySnakeId.size > 0) {
      snakes = snakes.map((s) => {
        const picked = pullRes.collectedBySnakeId.get(s.id);
        if (!picked || picked.length === 0) return s;
        for (const oldFood of picked) {
          events.push({
            type: 'eat',
            playerId: s.id,
            x: s.segments[0]?.x ?? oldFood.x,
            y: s.segments[0]?.y ?? oldFood.y,
            color: oldFood.color,
            foodKind: oldFood.foodKind,
          });
          const occupied = collectOccupiedPoints(
            snakes,
            workingFoods,
            powerUpStep.powerUps,
          );
          const pt = spawnFood(state.cols, state.rows, occupied, rng);
          if (pt) {
            const spec = pickBalancedFoodType(
              [oldFood.foodKind, ...workingFoods.slice(-3).map((f) => f.foodKind)],
              rng,
            );
            workingFoods.push({
              id: workingNextFoodId++,
              x: pt.x,
              y: pt.y,
              floatX: pt.x,
              floatY: pt.y,
              pulledBySnakeId: null,
              foodKind: spec.id,
              color: spec.color,
              highlightColor: spec.highlightColor,
            });
          }
        }
        return {
          ...s,
          score: s.score + picked.length,
          pendingGrowth: s.pendingGrowth + picked.length,
        };
      });
    }
  }

  let curr: P2PGameState = {
    ...state,
    elapsedMs: nextElapsedMs,
    remainingMs: nextRemainingMs,
    tickAccumulatorMs: state.tickAccumulatorMs + dtMs,
    snakes,
    foods: workingFoods,
    nextFoodId: workingNextFoodId,
    powerUps: powerUpStep.powerUps,
    nextPowerUpId: powerUpStep.nextPowerUpId,
    powerUpSpawnTimerMs: powerUpStep.powerUpSpawnTimerMs,
    shieldSpawnTimerMs: powerUpStep.shieldSpawnTimerMs,
    lastShieldSpawnPoint: powerUpStep.lastShieldSpawnPoint,
  };

  let stepped = false;
  let subSteps = 0;
  while (curr.tickAccumulatorMs >= curr.tickIntervalMs && subSteps < 3) {
    subSteps++;
    curr = {
      ...curr,
      tickAccumulatorMs: curr.tickAccumulatorMs - curr.tickIntervalMs,
    };
    const tickRes = stepSingleSimulationTick(curr, rng);
    curr = tickRes.state;
    if (tickRes.events.length > 0) {
      events.push(...tickRes.events);
    }
    stepped = true;
  }

  let status: 'playing' | 'ended' = 'playing';
  let winnerId: string | null = null;
  let winnerName: string | null = null;
  let isTie = false;

  if (!state.isUnlimited && nextRemainingMs <= 0) {
    status = 'ended';
    const winner = resolveP2PWinner(curr.snakes);
    winnerId = winner.winnerId;
    winnerName = winner.winnerName;
    isTie = winner.isTie;
  }

  const nextSeq = curr.seq + 1;

  return {
    state: {
      ...curr,
      seq: nextSeq,
      status,
      winnerId,
      winnerName,
      isTie,
      lastEvents: events,
    },
    stepped: stepped || events.length > 0 || status === 'ended',
    events,
  };
}

export function endP2PGameState(state: P2PGameState): P2PGameState {
  if (state.status === 'ended') return state;
  const winner = resolveP2PWinner(state.snakes);
  return {
    ...state,
    seq: state.seq + 1,
    status: 'ended',
    winnerId: winner.winnerId,
    winnerName: winner.winnerName,
    isTie: winner.isTie,
    lastEvents: [],
  };
}

export function toP2PGameSnapshot(
  state: P2PGameState,
  events: P2PRoundEvent[] = state.lastEvents,
  sentAt = Date.now(),
): P2PGameSnapshot {
  const safeInterval = Math.max(1, state.tickIntervalMs);
  const rawProgress = Math.max(
    0,
    Math.min(0.999, state.tickAccumulatorMs / safeInterval),
  );
  return {
    tick: state.tick,
    seq: state.seq,
    tickIntervalMs: state.tickIntervalMs,
    stepProgress: Math.round(rawProgress * 1000) / 1000,
    sentAt,
    cols: state.cols,
    rows: state.rows,
    status: state.status,
    isUnlimited: state.isUnlimited,
    elapsedMs: Math.round(state.elapsedMs),
    remainingMs: Math.round(state.remainingMs),
    winnerId: state.winnerId,
    winnerName: state.winnerName,
    isTie: state.isTie,
    snakes: state.snakes.map(
      (s): P2PSnakeSnapshot => ({
        id: s.id,
        name: s.name,
        skinId: s.skinId,
        isHost: s.isHost,
        connected: s.connected,
        segments: s.segments.map((pt) => ({ ...pt })),
        prevSegments: s.prevSegments.map((pt) => ({ ...pt })),
        direction: s.direction,
        score: s.score,
        kills: s.kills,
        deaths: s.deaths,
        alive: s.alive,
        respawnTimerMs: Math.round(s.respawnTimerMs),
        shieldRemainingMs: Math.round(s.shieldRemainingMs),
        magnetRemainingMs: Math.round(s.magnetRemainingMs),
        speedRemainingMs: Math.round(s.speedRemainingMs),
      }),
    ),
    foods: state.foods.map(
      (f): P2PFoodSnapshot => ({
        id: f.id,
        x: f.x,
        y: f.y,
        floatX: f.floatX ?? f.x,
        floatY: f.floatY ?? f.y,
        pulledBySnakeId: f.pulledBySnakeId ?? null,
        foodKind: f.foodKind ?? 'apple',
        color: f.color,
        highlightColor: f.highlightColor,
      }),
    ),
    powerUps: state.powerUps.map(
      (p): P2PPowerUpSnapshot => ({
        id: p.id,
        kind: p.kind,
        x: p.x,
        y: p.y,
        ttlMs: Math.round(p.ttlMs),
      }),
    ),
    events,
  };
}

function encodeDir(dir: Direction): P2PCompactDir {
  switch (dir) {
    case 'UP':
      return 'U';
    case 'DOWN':
      return 'D';
    case 'LEFT':
      return 'L';
    case 'RIGHT':
      return 'R';
  }
}

function decodeDir(dir: P2PCompactDir): Direction {
  switch (dir) {
    case 'U':
      return 'UP';
    case 'D':
      return 'DOWN';
    case 'L':
      return 'LEFT';
    case 'R':
      return 'RIGHT';
  }
}

function foodsUnchanged(
  a: readonly P2PFoodSnapshot[],
  b: readonly P2PFoodSnapshot[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const fa = a[i];
    const fb = b[i];
    if (
      fa.id !== fb.id ||
      fa.x !== fb.x ||
      fa.y !== fb.y ||
      Math.round(fa.floatX * 100) !== Math.round(fb.floatX * 100) ||
      Math.round(fa.floatY * 100) !== Math.round(fb.floatY * 100) ||
      fa.pulledBySnakeId !== fb.pulledBySnakeId ||
      fa.foodKind !== fb.foodKind
    ) {
      return false;
    }
  }
  return true;
}

function powerUpsUnchanged(
  a: readonly P2PPowerUpSnapshot[],
  b: readonly P2PPowerUpSnapshot[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const pa = a[i];
    const pb = b[i];
    if (
      pa.id !== pb.id ||
      pa.kind !== pb.kind ||
      pa.x !== pb.x ||
      pa.y !== pb.y ||
      Math.abs(pa.ttlMs - pb.ttlMs) > 150
    ) {
      return false;
    }
  }
  return true;
}

function buildCompactSegments(segments: readonly GridPoint[]): number[] {
  const flat = new Array<number>(segments.length * 2);
  for (let i = 0; i < segments.length; i++) {
    flat[i * 2] = segments[i].x;
    flat[i * 2 + 1] = segments[i].y;
  }
  return flat;
}

function unpackCompactSegments(flat: readonly number[]): GridPoint[] {
  const count = Math.floor(flat.length / 2);
  const out = new Array<GridPoint>(count);
  for (let i = 0; i < count; i++) {
    out[i] = { x: flat[i * 2] ?? 0, y: flat[i * 2 + 1] ?? 0 };
  }
  return out;
}

/**
 * Encodes a P2PGameSnapshot into a compact wire payload (flat segment coords,
 * omitted unchanged foods/powerups, omitted prevSegments) with periodic full keyframes.
 */
export function encodeP2PCompactSnapshot(
  snap: P2PGameSnapshot,
  prevSnap: P2PGameSnapshot | null,
  forceKeyframe = false,
  sentAt = snap.sentAt ?? Date.now(),
): P2PCompactWireSnapshot {
  const isKeyframe =
    forceKeyframe ||
    !prevSnap ||
    prevSnap.snakes.length !== snap.snakes.length ||
    snap.status === 'ended';

  const prevSnakeMap = prevSnap
    ? new Map(prevSnap.snakes.map((s) => [s.id, s]))
    : null;

  const snakes: P2PCompactSnakeWire[] = snap.snakes.map((s) => {
    const prevS = prevSnakeMap?.get(s.id);
    const includeMeta =
      isKeyframe || !prevS || prevS.name !== s.name || prevS.skinId !== s.skinId;
    const respawnEvent = snap.events.some(
      (ev) => ev.type === 'respawn' && ev.playerId === s.id,
    );
    const flippedAlive = Boolean(prevS && !prevS.alive && s.alive);
    const headJumped =
      Boolean(prevS && s.segments[0] && prevS.segments[0]) &&
      Math.abs(s.segments[0].x - prevS!.segments[0].x) > 1 &&
      Math.abs(s.segments[0].x - prevS!.segments[0].x) < snap.cols - 1 &&
      Math.abs(s.segments[0].y - prevS!.segments[0].y) > 1 &&
      Math.abs(s.segments[0].y - prevS!.segments[0].y) < snap.rows - 1;

    const entry: P2PCompactSnakeWire = {
      id: s.id,
      conn: s.connected ? 1 : 0,
      alive: s.alive ? 1 : 0,
      dir: encodeDir(s.direction),
      seg: buildCompactSegments(s.segments),
      sc: s.score,
    };
    if (includeMeta) {
      entry.name = s.name;
      entry.skinId = s.skinId;
      entry.host = s.isHost ? 1 : 0;
    }
    if (respawnEvent || flippedAlive || headJumped) {
      entry.resp = 1;
    }
    if (s.kills > 0) entry.k = s.kills;
    if (s.deaths > 0) entry.d = s.deaths;
    if (s.respawnTimerMs > 0) entry.rt = s.respawnTimerMs;
    if (s.shieldRemainingMs > 0) entry.sh = s.shieldRemainingMs;
    if (s.magnetRemainingMs > 0) entry.mg = s.magnetRemainingMs;
    if (s.speedRemainingMs > 0) entry.sp = s.speedRemainingMs;
    return entry;
  });

  const wire: P2PCompactWireSnapshot = {
    v: 2,
    kf: isKeyframe ? 1 : 0,
    seq: snap.seq,
    tick: snap.tick,
    sp: Math.round((snap.stepProgress ?? 0) * 1000) / 1000,
    el: snap.elapsedMs,
    rem: snap.remainingMs,
    sa: Math.round(sentAt),
    st: snap.status === 'ended' ? 1 : 0,
    sn: snakes,
  };

  if (isKeyframe) {
    wire.ti = snap.tickIntervalMs;
    wire.c = snap.cols;
    wire.r = snap.rows;
    wire.un = snap.isUnlimited ? 1 : 0;
  }

  if (snap.status === 'ended') {
    wire.winId = snap.winnerId;
    wire.winName = snap.winnerName;
    wire.tie = snap.isTie ? 1 : 0;
  }

  if (isKeyframe || !prevSnap || !foodsUnchanged(snap.foods, prevSnap.foods)) {
    wire.fd = snap.foods.map(
      (f): P2PCompactFoodTuple => [
        f.id,
        f.x,
        f.y,
        Math.round(f.floatX * 100) / 100,
        Math.round(f.floatY * 100) / 100,
        f.foodKind,
        f.pulledBySnakeId,
      ],
    );
  }

  if (
    isKeyframe ||
    !prevSnap ||
    !powerUpsUnchanged(snap.powerUps, prevSnap.powerUps)
  ) {
    wire.pu = snap.powerUps.map(
      (p): P2PPowerUpSnapshot extends never ? never : P2PCompactPowerUpTuple => [
        p.id,
        p.kind,
        p.x,
        p.y,
        p.ttlMs,
      ],
    );
  }

  if (snap.events.length > 0) {
    wire.ev = snap.events;
  }

  return wire;
}

/**
 * Decodes a compact wire snapshot against the last known full snapshot.
 * Requests a fresh keyframe if a delta arrives before any baseline or for an unknown player.
 */
export function decodeP2PCompactSnapshot(
  wire: P2PCompactWireSnapshot,
  prevSnap: P2PGameSnapshot | null,
): { snapshot: P2PGameSnapshot | null; needsKeyframe: boolean } {
  if (wire.kf === 0 && !prevSnap) {
    return { snapshot: null, needsKeyframe: true };
  }

  const prevSnakeMap = prevSnap
    ? new Map(prevSnap.snakes.map((s) => [s.id, s]))
    : null;

  const snakes: P2PSnakeSnapshot[] = [];
  for (const ws of wire.sn) {
    const prevS = prevSnakeMap?.get(ws.id);
    if (!ws.name && !prevS) {
      return { snapshot: null, needsKeyframe: true };
    }
    const segments = unpackCompactSegments(ws.seg);
    let prevSegments: GridPoint[];
    if (ws.resp === 1 || !prevS || (!prevS.alive && ws.alive === 1)) {
      prevSegments = segments.map((pt) => ({ ...pt }));
    } else if (prevSnap && wire.tick === prevSnap.tick) {
      prevSegments = prevS.prevSegments.map((pt) => ({ ...pt }));
    } else if (prevSnap && wire.tick === prevSnap.tick + 1) {
      prevSegments = segments.map((_, idx) => {
        const ref = prevS.segments[idx] ?? prevS.segments[prevS.segments.length - 1] ?? segments[idx];
        return { x: ref.x, y: ref.y };
      });
    } else {
      prevSegments = segments.map((_, idx) => {
        const nextIdx = Math.min(segments.length - 1, idx + 1);
        return { x: segments[nextIdx].x, y: segments[nextIdx].y };
      });
    }

    snakes.push({
      id: ws.id,
      name: ws.name ?? prevS!.name,
      skinId: ws.skinId ?? prevS!.skinId,
      isHost: ws.host !== undefined ? ws.host === 1 : prevS!.isHost,
      connected: ws.conn === 1,
      alive: ws.alive === 1,
      direction: decodeDir(ws.dir),
      segments,
      prevSegments,
      score: ws.sc,
      kills: ws.k ?? 0,
      deaths: ws.d ?? 0,
      respawnTimerMs: ws.rt ?? 0,
      shieldRemainingMs: ws.sh ?? 0,
      magnetRemainingMs: ws.mg ?? 0,
      speedRemainingMs: ws.sp ?? 0,
    });
  }

  const foods: P2PFoodSnapshot[] = wire.fd
    ? wire.fd.map(([id, x, y, fx, fy, kind, pulledBy]) => {
        const spec = getNaturalFoodSpec(kind);
        return {
          id,
          x,
          y,
          floatX: fx,
          floatY: fy,
          pulledBySnakeId: pulledBy,
          foodKind: kind,
          color: spec.color,
          highlightColor: spec.highlightColor,
        };
      })
    : (prevSnap?.foods.map((f) => ({ ...f })) ?? []);

  const powerUps: P2PPowerUpSnapshot[] = wire.pu
    ? wire.pu.map(([id, kind, x, y, ttlMs]) => ({
        id,
        kind,
        x,
        y,
        ttlMs,
      }))
    : (prevSnap?.powerUps.map((p) => ({ ...p })) ?? []);

  return {
    needsKeyframe: false,
    snapshot: {
      tick: wire.tick,
      seq: wire.seq,
      tickIntervalMs: wire.ti ?? prevSnap?.tickIntervalMs ?? P2P_SIM_TICK_MS,
      stepProgress: wire.sp,
      sentAt: wire.sa,
      cols: wire.c ?? prevSnap?.cols ?? P2P_ARENA_COLS,
      rows: wire.r ?? prevSnap?.rows ?? P2P_ARENA_ROWS,
      status: wire.st === 1 ? 'ended' : 'playing',
      isUnlimited: wire.un !== undefined ? wire.un === 1 : (prevSnap?.isUnlimited ?? false),
      elapsedMs: wire.el,
      remainingMs: wire.rem,
      winnerId: wire.st === 1 ? (wire.winId ?? null) : null,
      winnerName: wire.st === 1 ? (wire.winName ?? null) : null,
      isTie: wire.st === 1 ? wire.tie === 1 : false,
      snakes,
      foods,
      powerUps,
      events: wire.ev ?? [],
    },
  };
}

/**
 * Updates a reusable BotMatchState buffer in-place from a P2PGameSnapshot
 * so 60 FPS canvas rendering avoids per-frame array/object allocations.
 */
export function syncP2PRenderBuffer(
  existing: BotMatchState | null,
  snapshot: P2PGameSnapshot,
  localPlayerId: string,
): BotMatchState {
  const target: BotMatchState = existing ?? {
    cols: snapshot.cols,
    rows: snapshot.rows,
    botCount: 1,
    botSpeed: 'medium',
    botDifficulty: 'easy',
    snakes: [],
    foods: [],
    nextFoodId: snapshot.foods.length + 1,
    lastTickEliminations: [],
    status: snapshot.status === 'ended' ? 'player_won' : 'playing',
    powerUps: [],
  };

  target.cols = snapshot.cols;
  target.rows = snapshot.rows;
  target.nextFoodId = snapshot.foods.length + 1;
  target.status = snapshot.status === 'ended' ? 'player_won' : 'playing';

  // Local player first, preserve relative order for remote snakes without sorting overhead
  const count = snapshot.snakes.length;
  target.snakes.length = count;

  let writeIdx = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < count; i++) {
      const s = snapshot.snakes[i];
      const isLocal = s.id === localPlayerId;
      if ((pass === 0 && !isLocal) || (pass === 1 && isLocal)) continue;

      const skin = getSkinById(s.skinId);
      const slot: BotMatchSnake = {
        id: s.id,
        name: s.name,
        isBot: !isLocal,
        skinId: skin.id,
        color: skin.primaryColor,
        bodyColor: skin.secondaryColor,
        outlineColor: skin.outlineColor,
        highlightColor: skin.accentColor,
        segments: s.segments,
        prevSegments: s.prevSegments,
        direction: s.direction,
        directionQueue: [],
        score: s.score,
        scoreTransferred: false,
        pendingGrowth: 0,
        moveAccumulatorMs: 0,
        alive: s.alive,
        justAte: false,
        lastEatPoint: null,
        lastEatColor: null,
        magnetRemainingMs: s.magnetRemainingMs,
        shieldRemainingMs: s.shieldRemainingMs,
        speedRemainingMs: s.speedRemainingMs,
      };
      target.snakes[writeIdx++] = slot;
    }
  }

  target.foods.length = snapshot.foods.length;
  for (let i = 0; i < snapshot.foods.length; i++) {
    const f = snapshot.foods[i];
    const slot = target.foods[i];
    if (slot) {
      slot.id = f.id;
      slot.x = f.x;
      slot.y = f.y;
      slot.floatX = f.floatX;
      slot.floatY = f.floatY;
      slot.pulledBySnakeId = f.pulledBySnakeId;
      slot.foodKind = f.foodKind;
      slot.color = f.color;
      slot.highlightColor = f.highlightColor;
    } else {
      target.foods[i] = { ...f };
    }
  }

  const powerUps = (target.powerUps ??= []);
  powerUps.length = snapshot.powerUps.length;
  for (let i = 0; i < snapshot.powerUps.length; i++) {
    const p = snapshot.powerUps[i];
    const slot = powerUps[i];
    if (slot) {
      slot.id = p.id;
      slot.kind = p.kind;
      slot.x = p.x;
      slot.y = p.y;
      slot.ttlMs = p.ttlMs;
    } else {
      powerUps[i] = { ...p };
    }
  }

  return target;
}

/**
 * Adapts a replicated P2PGameSnapshot into a BotMatchState so the existing high-fidelity
 * drawBotMatch canvas renderer draws all P2P snakes, skins, natural foods, power-ups, and effects cleanly.
 */
export function p2pSnapshotToRenderState(
  snapshot: P2PGameSnapshot,
  localPlayerId: string,
): BotMatchState {
  return syncP2PRenderBuffer(null, snapshot, localPlayerId);
}
