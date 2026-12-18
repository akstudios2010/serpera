import type { Direction, GridPoint, NaturalFoodId, PowerUpKind } from './types';

export const ROOM_CODE_LENGTH = 6;
// Unambiguous uppercase alphanumeric characters (excludes 0/O, 1/I/L for readability, while still accepting any A-Z0-9 on input)
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;

export const MAX_P2P_PLAYERS = 10;
export const MIN_P2P_PLAYERS = 2;

export const PEER_ID_PREFIX = 'serpera-snake-room-';

export const DEFAULT_P2P_ROUND_SECONDS = 90;
export const UNLIMITED_P2P_ROUND_SECONDS = 0;
export const P2P_FIXED_SIM_HZ = 25;
export const P2P_FIXED_SIM_TICK_MS = 40; // 25 simulation ticks/second
export const P2P_SIM_TICK_MS = 120; // snake cell step interval (3 fixed sim ticks = 1 cell)
export const P2P_STATE_BROADCAST_MIN_MS = 50; // 20 Hz ceiling
export const P2P_STATE_BROADCAST_MS = 66; // ~15 Hz nominal baseline
export const P2P_STATE_BROADCAST_MAX_MS = 100; // 10 Hz floor under load
export const P2P_KEYFRAME_INTERVAL = 12; // full keyframe every ~12 broadcasts (~0.8s)
export const P2P_DATA_CHANNEL_HIGH_WATER_BYTES = 49_152; // 48 KB per-peer backpressure guard
export const P2P_RESPAWN_DELAY_MS = 2500;
export const P2P_SPAWN_SHIELD_MS = 2000;

export function computeAdaptiveBroadcastIntervalMs(
  playerCount: number,
  maxBufferedBytes = 0,
): number {
  let baseMs =
    playerCount <= 3
      ? 55 // ~18 Hz
      : playerCount <= 6
        ? P2P_STATE_BROADCAST_MS // ~15 Hz
        : 85; // ~12 Hz for 7-10 players
  if (maxBufferedBytes > P2P_DATA_CHANNEL_HIGH_WATER_BYTES) {
    baseMs = P2P_STATE_BROADCAST_MAX_MS;
  } else if (maxBufferedBytes > 16_384) {
    baseMs = Math.min(P2P_STATE_BROADCAST_MAX_MS, baseMs + 15);
  }
  return Math.max(
    P2P_STATE_BROADCAST_MIN_MS,
    Math.min(P2P_STATE_BROADCAST_MAX_MS, baseMs),
  );
}

export const P2P_HOST_REGISTER_TIMEOUT_MS = 12_000;
export const P2P_CONNECT_TIMEOUT_MS = 15_000;
export const P2P_HANDSHAKE_TIMEOUT_MS = 6_000;
export const P2P_PING_INTERVAL_MS = 2_500;
export const P2P_HEARTBEAT_TIMEOUT_MS = 11_000;
export const P2P_MAX_RECONNECT_ATTEMPTS = 2;

export interface P2PIceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export const DEFAULT_STUN_ICE_SERVERS: readonly P2PIceServerConfig[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export interface P2PTransportConfig {
  peerHost?: string;
  peerPort?: number;
  peerPath?: string;
  secure?: boolean;
  iceServers: P2PIceServerConfig[];
  turnServers?: P2PIceServerConfig[];
}

export function parseTurnServersEnv(raw?: string | null): P2PIceServerConfig[] {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is P2PIceServerConfig =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        (typeof (entry as P2PIceServerConfig).urls === 'string' ||
          Array.isArray((entry as P2PIceServerConfig).urls)),
    );
  } catch {
    return [];
  }
}

export function createPeerJSConfig(
  customTurnServers: P2PIceServerConfig[] = [],
  overrides: Partial<Omit<P2PTransportConfig, 'iceServers' | 'turnServers'>> = {},
): P2PTransportConfig {
  const iceServers: P2PIceServerConfig[] = [
    ...DEFAULT_STUN_ICE_SERVERS.map((s) => ({ ...s })),
    ...customTurnServers.map((s) => ({ ...s })),
  ];
  return {
    iceServers,
    turnServers: customTurnServers.length > 0 ? customTurnServers : undefined,
    ...overrides,
  };
}

export function normalizeRoomCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code);
}

export function generateP2PRoomCode(rng: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length;
    out += ROOM_CODE_ALPHABET[idx];
  }
  return out;
}

/**
 * Deterministic room-code -> PeerJS host Peer ID mapping.
 * Uses the exact normalized 6-character uppercase room code as the Host's PeerJS ID
 * so joining players connect directly to that room code without any database.
 */
export function roomCodeToPeerId(rawCode: string): string {
  const normalized = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(normalized)) {
    throw new Error(`Invalid room code "${rawCode}"`);
  }
  return normalized;
}

export function createGuestPeerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sp-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `sp-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36).slice(-4)}`;
}

export function sanitizePlayerName(raw: string, fallback = 'Player'): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeRoomName(raw: string, fallback = 'Serpera Room'): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 28);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function clampMaxPlayers(value: number): number {
  if (!Number.isFinite(value)) return MAX_P2P_PLAYERS;
  return Math.max(MIN_P2P_PLAYERS, Math.min(MAX_P2P_PLAYERS, Math.round(value)));
}

export function normalizeP2PRoundSeconds(value?: number): number {
  if (value === UNLIMITED_P2P_ROUND_SECONDS) return UNLIMITED_P2P_ROUND_SECONDS;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_P2P_ROUND_SECONDS;
  }
  const rounded = Math.round(value);
  if (rounded <= 0) return UNLIMITED_P2P_ROUND_SECONDS;
  return Math.max(30, Math.min(300, rounded));
}

export type P2PJoinRejectionReason =
  | 'room_full'
  | 'wrong_password'
  | 'duplicate_player'
  | 'invalid_request'
  | 'room_closed'
  | 'host_unavailable';

export interface P2PRoomSettings {
  roomCode: string;
  roomName: string;
  hasPassword: boolean;
  maxPlayers: number;
  roundSeconds: number;
}

export interface P2PLobbyPlayer {
  id: string;
  name: string;
  skinId: string;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
  pingMs: number | null;
}

export interface P2PLobbySnapshot {
  room: P2PRoomSettings;
  hostId: string;
  hostName: string;
  phase: 'lobby' | 'playing' | 'ended';
  players: P2PLobbyPlayer[];
  seq: number;
}

export interface P2PSnakeSnapshot {
  id: string;
  name: string;
  skinId: string;
  isHost: boolean;
  connected: boolean;
  segments: GridPoint[];
  prevSegments: GridPoint[];
  direction: Direction;
  score: number;
  kills: number;
  deaths: number;
  alive: boolean;
  respawnTimerMs: number;
  shieldRemainingMs: number;
  magnetRemainingMs: number;
  speedRemainingMs: number;
}

export interface P2PFoodSnapshot {
  id: number;
  x: number;
  y: number;
  floatX: number;
  floatY: number;
  pulledBySnakeId: string | null;
  foodKind: NaturalFoodId;
  color: string;
  highlightColor: string;
}

export interface P2PPowerUpSnapshot {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  ttlMs: number;
}

export interface P2PRoundEvent {
  type: 'eat' | 'kill' | 'respawn' | 'powerup';
  playerId: string;
  x: number;
  y: number;
  color?: string;
  foodKind?: NaturalFoodId;
  killerId?: string | null;
  powerUpKind?: PowerUpKind;
}

export interface P2PGameSnapshot {
  tick: number;
  seq: number;
  tickIntervalMs: number;
  stepProgress?: number;
  sentAt?: number;
  cols: number;
  rows: number;
  status: 'playing' | 'ended';
  isUnlimited: boolean;
  elapsedMs: number;
  remainingMs: number;
  winnerId: string | null;
  winnerName: string | null;
  isTie: boolean;
  snakes: P2PSnakeSnapshot[];
  foods: P2PFoodSnapshot[];
  powerUps: P2PPowerUpSnapshot[];
  events: P2PRoundEvent[];
}

export type P2PCompactDir = 'U' | 'D' | 'L' | 'R';

export interface P2PCompactSnakeWire {
  id: string;
  name?: string;
  skinId?: string;
  host?: 0 | 1;
  conn: 0 | 1;
  alive: 0 | 1;
  resp?: 1;
  dir: P2PCompactDir;
  seg: number[];
  sc: number;
  k?: number;
  d?: number;
  rt?: number;
  sh?: number;
  mg?: number;
  sp?: number;
}

export type P2PCompactFoodTuple = [
  id: number,
  x: number,
  y: number,
  fx: number,
  fy: number,
  kind: NaturalFoodId,
  pulledBy: string | null,
];

export type P2PCompactPowerUpTuple = [
  id: number,
  kind: PowerUpKind,
  x: number,
  y: number,
  ttlMs: number,
];

export interface P2PCompactWireSnapshot {
  v: 2;
  kf: 0 | 1;
  seq: number;
  tick: number;
  sp: number;
  el: number;
  rem: number;
  sa: number;
  st: 0 | 1;
  ti?: number;
  c?: number;
  r?: number;
  un?: 0 | 1;
  winId?: string | null;
  winName?: string | null;
  tie?: 0 | 1;
  sn: P2PCompactSnakeWire[];
  fd?: P2PCompactFoodTuple[];
  pu?: P2PCompactPowerUpTuple[];
  ev?: P2PRoundEvent[];
}

export type P2PClientToHostMessage =
  | {
      type: 'join_request';
      clientId: string;
      username: string;
      skinId: string;
      roomCode: string;
      password: string;
    }
  | {
      type: 'player_input';
      clientId: string;
      seq: number;
      direction: Direction;
    }
  | {
      type: 'leave_room';
      clientId: string;
    }
  | {
      type: 'ping';
      clientId: string;
      sentAt: number;
    }
  | {
      type: 'request_keyframe';
      clientId: string;
      lastSeq: number;
    };

export type P2PHostToClientMessage =
  | {
      type: 'join_accepted';
      assignedPlayerId: string;
      lobby: P2PLobbySnapshot;
      game: P2PGameSnapshot | null;
    }
  | {
      type: 'join_rejected';
      reason: P2PJoinRejectionReason;
      message: string;
    }
  | {
      type: 'lobby_state';
      lobby: P2PLobbySnapshot;
    }
  | {
      type: 'game_state';
      game: P2PGameSnapshot;
    }
  | {
      type: 'game_delta';
      game: P2PCompactWireSnapshot;
    }
  | {
      type: 'return_to_lobby';
      lobby: P2PLobbySnapshot;
    }
  | {
      type: 'kicked';
      reason: string;
    }
  | {
      type: 'room_closed';
      reason: string;
    }
  | {
      type: 'pong';
      sentAt: number;
      serverTime: number;
    };

export type P2PWireMessage = P2PClientToHostMessage | P2PHostToClientMessage;

export function isValidDirectionValue(dir: unknown): dir is Direction {
  return dir === 'UP' || dir === 'DOWN' || dir === 'LEFT' || dir === 'RIGHT';
}

export function isP2PClientToHostMessage(msg: unknown): msg is P2PClientToHostMessage {
  if (!msg || typeof msg !== 'object') return false;
  const raw = msg as Record<string, unknown>;
  switch (raw.type) {
    case 'join_request':
      return (
        typeof raw.clientId === 'string' &&
        raw.clientId.length > 0 &&
        typeof raw.username === 'string' &&
        typeof raw.skinId === 'string' &&
        typeof raw.roomCode === 'string' &&
        typeof raw.password === 'string'
      );
    case 'player_input':
      return (
        typeof raw.clientId === 'string' &&
        typeof raw.seq === 'number' &&
        Number.isFinite(raw.seq) &&
        isValidDirectionValue(raw.direction)
      );
    case 'leave_room':
      return typeof raw.clientId === 'string';
    case 'ping':
      return (
        typeof raw.clientId === 'string' &&
        typeof raw.sentAt === 'number' &&
        Number.isFinite(raw.sentAt)
      );
    case 'request_keyframe':
      return (
        typeof raw.clientId === 'string' &&
        typeof raw.lastSeq === 'number' &&
        Number.isFinite(raw.lastSeq)
      );
    default:
      return false;
  }
}

export function isP2PHostToClientMessage(msg: unknown): msg is P2PHostToClientMessage {
  if (!msg || typeof msg !== 'object') return false;
  const raw = msg as Record<string, unknown>;
  switch (raw.type) {
    case 'join_accepted':
      return (
        typeof raw.assignedPlayerId === 'string' &&
        typeof raw.lobby === 'object' &&
        raw.lobby !== null
      );
    case 'join_rejected':
      return typeof raw.reason === 'string' && typeof raw.message === 'string';
    case 'lobby_state':
    case 'return_to_lobby':
      return typeof raw.lobby === 'object' && raw.lobby !== null;
    case 'game_state':
      return typeof raw.game === 'object' && raw.game !== null;
    case 'game_delta': {
      const g = raw.game as Record<string, unknown> | null;
      return (
        typeof g === 'object' &&
        g !== null &&
        g.v === 2 &&
        typeof g.seq === 'number' &&
        typeof g.tick === 'number' &&
        Array.isArray(g.sn)
      );
    }
    case 'kicked':
    case 'room_closed':
      return typeof raw.reason === 'string';
    case 'pong':
      return typeof raw.sentAt === 'number' && typeof raw.serverTime === 'number';
    default:
      return false;
  }
}

export function shouldApplyP2PStateUpdate(
  currentTick: number,
  currentSeq: number,
  incomingTick: number,
  incomingSeq: number,
): boolean {
  if (incomingSeq > currentSeq) return true;
  if (incomingSeq < currentSeq) return false;
  return incomingTick > currentTick;
}
