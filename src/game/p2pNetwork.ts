import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import {
  addPlayerToHostRoom,
  createHostRoomState,
  removePlayerFromHostRoom,
  renameHostRoom,
  toLobbySnapshot,
  validateHostJoinRequest,
  type HostRoomState,
} from './p2pEngine';
import {
  createPeerJSConfig,
  generateP2PRoomCode,
  isP2PClientToHostMessage,
  isP2PHostToClientMessage,
  isValidRoomCode,
  normalizeRoomCode,
  P2P_CONNECT_TIMEOUT_MS,
  P2P_HANDSHAKE_TIMEOUT_MS,
  P2P_HEARTBEAT_TIMEOUT_MS,
  P2P_MAX_RECONNECT_ATTEMPTS,
  P2P_PING_INTERVAL_MS,
  parseTurnServersEnv,
  roomCodeToPeerId,
  type P2PClientToHostMessage,
  type P2PGameSnapshot,
  type P2PHostToClientMessage,
  type P2PIceServerConfig,
  type P2PJoinRejectionReason,
  type P2PLobbySnapshot,
} from './p2pProtocol';
import type { Direction } from './types';

export type P2PConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface PeerLikeDataConnection {
  readonly peer: string;
  readonly open: boolean;
  readonly peerConnection?: RTCPeerConnection | null;
  send(data: unknown): void;
  close(): void;
  on(event: string, listener: (...args: any[]) => void): unknown;
}

export interface PeerLikeInstance {
  readonly id: string;
  readonly destroyed: boolean;
  readonly disconnected: boolean;
  connect(
    peer: string,
    options?: { reliable?: boolean; serialization?: string },
  ): PeerLikeDataConnection;
  reconnect(): void;
  destroy(): void;
  on(event: string, listener: (...args: any[]) => void): unknown;
}

export type PeerConstructor = (id?: string, options?: PeerOptions) => PeerLikeInstance;

export function createClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `p-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultPeerFactory(id?: string, options?: PeerOptions): PeerLikeInstance {
  if (id) {
    return new Peer(id, options) as unknown as PeerLikeInstance;
  }
  return (options ? new Peer(options) : new Peer()) as unknown as PeerLikeInstance;
}

function getDefaultTurnServers(): P2PIceServerConfig[] {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return parseTurnServersEnv(env?.VITE_P2P_TURN_SERVERS);
}

function buildPeerOptions(turnServers: P2PIceServerConfig[] = []): PeerOptions {
  const effectiveTurn = turnServers.length > 0 ? turnServers : getDefaultTurnServers();
  const cfg = createPeerJSConfig(effectiveTurn);
  return {
    debug: 1,
    config: {
      iceServers: cfg.iceServers as RTCIceServer[],
    },
  };
}

export interface P2PHostCallbacks {
  onStatusChange?: (status: P2PConnectionStatus, note: string | null) => void;
  onLobbyChange?: (lobby: P2PLobbySnapshot) => void;
  onPlayerJoined?: (playerId: string, username: string, skinId: string) => void;
  onPlayerLeft?: (playerId: string, reason: 'left' | 'kicked' | 'disconnected') => void;
  onPlayerInput?: (playerId: string, direction: Direction, seq: number) => void;
  onError?: (message: string) => void;
}

export interface CreateHostSessionParams {
  roomName: string;
  username: string;
  skinId: string;
  password?: string;
  maxPlayers: number;
  roundSeconds?: number;
  initialRoomCode?: string;
  turnServers?: P2PIceServerConfig[];
  peerFactory?: PeerConstructor;
  callbacks: P2PHostCallbacks;
}

/**
 * Host-Authoritative Star Topology Manager:
 * - Registers deterministic PeerJS host ID derived from 6-char room code
 * - Accepts up to (maxPlayers - 1) guest DataConnections (hard cap 10 players total)
 * - Validates join handshakes (code, optional password, capacity, duplicates)
 * - Routes player inputs to authoritative engine & broadcasts lobby/game state
 */
export class P2PHostSession {
  readonly hostId: string;
  private peer: PeerLikeInstance | null = null;
  private room: HostRoomState;
  private latestGameSnapshot: P2PGameSnapshot | null = null;
  private connectionsByClientId = new Map<string, PeerLikeDataConnection>();
  private clientIdByPeerId = new Map<string, string>();
  private lastSeenByClientId = new Map<string, number>();
  private pingMonitorTimer: ReturnType<typeof setInterval> | null = null;
  private closed = false;
  private codeAttempts = 0;
  private readonly maxCodeAttempts = 3;
  private readonly callbacks: P2PHostCallbacks;
  private readonly turnServers: P2PIceServerConfig[];
  private readonly peerFactory: PeerConstructor;

  constructor(params: CreateHostSessionParams) {
    this.hostId = createClientId();
    this.callbacks = params.callbacks;
    this.turnServers = params.turnServers ?? [];
    this.peerFactory = params.peerFactory ?? defaultPeerFactory;

    const code = params.initialRoomCode
      ? normalizeRoomCode(params.initialRoomCode)
      : generateP2PRoomCode();
    const validCode = isValidRoomCode(code) ? code : generateP2PRoomCode();

    this.room = createHostRoomState({
      roomCode: validCode,
      roomName: params.roomName,
      password: params.password,
      maxPlayers: params.maxPlayers,
      roundSeconds: params.roundSeconds,
      hostId: this.hostId,
      hostName: params.username,
      hostSkinId: params.skinId,
    });
  }

  getRoomSnapshot(): P2PLobbySnapshot {
    return toLobbySnapshot(this.room);
  }

  getRoomCode(): string {
    return this.room.roomCode;
  }

  start(): void {
    if (this.closed) return;
    this.initPeerWithCurrentCode();
  }

  private initPeerWithCurrentCode(): void {
    if (this.closed) return;
    this.codeAttempts += 1;
    this.callbacks.onStatusChange?.('connecting', 'Registering P2P host on PeerJS signaling...');

    let peerId: string;
    try {
      peerId = roomCodeToPeerId(this.room.roomCode);
    } catch {
      this.room = { ...this.room, roomCode: generateP2PRoomCode() };
      peerId = roomCodeToPeerId(this.room.roomCode);
    }

    const peer = this.peerFactory(peerId, buildPeerOptions(this.turnServers));
    this.peer = peer;

    peer.on('open', () => {
      if (this.closed || this.peer !== peer) return;
      this.callbacks.onStatusChange?.(
        'connected',
        `Room ${this.room.roomCode} live via WebRTC P2P`,
      );
      this.callbacks.onLobbyChange?.(this.getRoomSnapshot());
      this.startConnectionMonitor();
    });

    peer.on('connection', (conn: PeerLikeDataConnection) => {
      if (this.closed || this.peer !== peer) {
        try {
          conn.close();
        } catch {
          // ignore
        }
        return;
      }
      this.handleIncomingConnection(conn);
    });

    peer.on('disconnected', () => {
      if (this.closed || this.peer !== peer) return;
      this.callbacks.onStatusChange?.(
        'reconnecting',
        'Signaling paused — reconnecting while preserving active peers...',
      );
      try {
        peer.reconnect();
      } catch {
        // ignore reconnect error; PeerJS error listener handles fatal issues
      }
    });

    peer.on('error', (err: { type?: string; message?: string }) => {
      if (this.closed || this.peer !== peer) return;
      if (err?.type === 'unavailable-id' && this.codeAttempts < this.maxCodeAttempts) {
        // Duplicate room code currently taken on public PeerJS signaling -> roll a fresh code cleanly
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        this.room = {
          ...this.room,
          roomCode: generateP2PRoomCode(),
          lobbySeq: this.room.lobbySeq + 1,
        };
        this.initPeerWithCurrentCode();
        return;
      }
      const message =
        err?.type === 'unavailable-id'
          ? 'Unable to allocate unique room code. Please try creating the room again.'
          : err?.type === 'network' || err?.type === 'server-error' || err?.type === 'socket-error'
            ? 'Could not reach PeerJS signaling server. Check your internet connection and retry.'
            : err?.message || 'PeerJS host error.';
      this.callbacks.onStatusChange?.('error', message);
      this.callbacks.onError?.(message);
    });
  }

  private startConnectionMonitor(): void {
    if (this.pingMonitorTimer !== null) {
      globalThis.clearInterval(this.pingMonitorTimer);
    }
    this.pingMonitorTimer = globalThis.setInterval(() => {
      if (this.closed) return;
      const now = Date.now();
      for (const [clientId, lastSeen] of this.lastSeenByClientId.entries()) {
        if (now - lastSeen > P2P_HEARTBEAT_TIMEOUT_MS + 3500) {
          this.dropClient(clientId, 'disconnected');
        }
      }
    }, 2500);
  }

  private handleIncomingConnection(conn: PeerLikeDataConnection): void {
    let handshakeCompleted = false;
    let assignedClientId: string | null = null;

    const handshakeTimeout = globalThis.setTimeout(() => {
      if (!handshakeCompleted && !this.closed) {
        try {
          conn.close();
        } catch {
          // ignore
        }
      }
    }, P2P_HANDSHAKE_TIMEOUT_MS);

    let iceMonitorAttached = false;
    const monitorIce = () => {
      if (iceMonitorAttached) return;
      const pc = conn.peerConnection;
      if (!pc || typeof pc.addEventListener !== 'function') return;
      iceMonitorAttached = true;
      pc.addEventListener('iceconnectionstatechange', () => {
        if (
          pc.iceConnectionState === 'failed' ||
          pc.iceConnectionState === 'closed'
        ) {
          if (assignedClientId) {
            this.dropClient(assignedClientId, 'disconnected');
          }
        }
      });
    };

    conn.on('open', () => {
      monitorIce();
    });

    conn.on('data', (raw: unknown) => {
      if (this.closed) return;
      if (!isP2PClientToHostMessage(raw)) return;

      if (raw.type === 'join_request') {
        if (handshakeCompleted) return;
        globalThis.clearTimeout(handshakeTimeout);

        const validation = validateHostJoinRequest(this.room, raw);
        if (!validation.ok) {
          this.sendToConn(conn, {
            type: 'join_rejected',
            reason: validation.reason ?? 'invalid_request',
            message: validation.message ?? 'Unable to join room.',
          });
          globalThis.setTimeout(() => {
            try {
              conn.close();
            } catch {
              // ignore
            }
          }, 80);
          return;
        }

        const existingConnForPeer = this.clientIdByPeerId.get(conn.peer);
        if (existingConnForPeer) {
          this.sendToConn(conn, {
            type: 'join_rejected',
            reason: 'duplicate_player',
            message: 'Duplicate peer connection rejected.',
          });
          return;
        }

        handshakeCompleted = true;
        assignedClientId = raw.clientId;
        this.room = addPlayerToHostRoom(this.room, {
          clientId: raw.clientId,
          username: validation.assignedName ?? raw.username,
          skinId: raw.skinId,
        });
        this.connectionsByClientId.set(raw.clientId, conn);
        this.clientIdByPeerId.set(conn.peer, raw.clientId);
        this.lastSeenByClientId.set(raw.clientId, Date.now());

        const addedPlayer = this.room.players.find((p) => p.id === raw.clientId);
        const lobbySnap = this.getRoomSnapshot();

        this.sendToConn(conn, {
          type: 'join_accepted',
          assignedPlayerId: raw.clientId,
          lobby: lobbySnap,
          game: this.room.phase === 'playing' ? this.latestGameSnapshot : null,
        });

        this.broadcastLobbyState(raw.clientId);
        this.callbacks.onLobbyChange?.(lobbySnap);
        this.callbacks.onPlayerJoined?.(
          raw.clientId,
          addedPlayer?.name ?? raw.username,
          addedPlayer?.skinId ?? raw.skinId,
        );
        return;
      }

      if (!handshakeCompleted || !assignedClientId || raw.clientId !== assignedClientId) {
        return;
      }

      this.lastSeenByClientId.set(assignedClientId, Date.now());

      if (raw.type === 'player_input') {
        this.callbacks.onPlayerInput?.(assignedClientId, raw.direction, raw.seq);
      } else if (raw.type === 'ping') {
        this.sendToConn(conn, {
          type: 'pong',
          sentAt: raw.sentAt,
          serverTime: Date.now(),
        });
      } else if (raw.type === 'leave_room') {
        this.dropClient(assignedClientId, 'left');
      }
    });

    conn.on('close', () => {
      globalThis.clearTimeout(handshakeTimeout);
      if (assignedClientId) {
        this.dropClient(assignedClientId, 'disconnected');
      }
    });

    conn.on('error', () => {
      globalThis.clearTimeout(handshakeTimeout);
      if (assignedClientId) {
        this.dropClient(assignedClientId, 'disconnected');
      }
    });
  }

  private dropClient(
    clientId: string,
    reason: 'left' | 'kicked' | 'disconnected',
  ): void {
    const conn = this.connectionsByClientId.get(clientId);
    if (!conn && !this.room.players.some((p) => p.id === clientId)) {
      return;
    }
    this.connectionsByClientId.delete(clientId);
    this.lastSeenByClientId.delete(clientId);
    if (conn) {
      this.clientIdByPeerId.delete(conn.peer);
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    const prevCount = this.room.players.length;
    this.room = removePlayerFromHostRoom(this.room, clientId);
    if (this.room.players.length !== prevCount) {
      const snap = this.getRoomSnapshot();
      this.broadcastLobbyState();
      this.callbacks.onLobbyChange?.(snap);
      this.callbacks.onPlayerLeft?.(clientId, reason);
    }
  }

  private sendToConn(conn: PeerLikeDataConnection, msg: P2PHostToClientMessage): void {
    try {
      if (conn.open) {
        conn.send(msg);
      }
    } catch {
      // ignore send errors on closing channel
    }
  }

  private broadcast(msg: P2PHostToClientMessage, excludeClientId?: string): void {
    for (const [clientId, conn] of this.connectionsByClientId.entries()) {
      if (excludeClientId && clientId === excludeClientId) continue;
      this.sendToConn(conn, msg);
    }
  }

  private broadcastLobbyState(excludeClientId?: string): void {
    this.broadcast({ type: 'lobby_state', lobby: this.getRoomSnapshot() }, excludeClientId);
  }

  renameRoom(nextName: string): void {
    if (this.closed) return;
    const nextRoom = renameHostRoom(this.room, nextName);
    if (nextRoom !== this.room) {
      this.room = nextRoom;
      const snap = this.getRoomSnapshot();
      this.broadcastLobbyState();
      this.callbacks.onLobbyChange?.(snap);
    }
  }

  kickPlayer(clientId: string): void {
    if (this.closed || clientId === this.hostId) return;
    const conn = this.connectionsByClientId.get(clientId);
    if (conn) {
      this.sendToConn(conn, {
        type: 'kicked',
        reason: 'You were removed from the room by the host.',
      });
    }
    globalThis.setTimeout(() => {
      this.dropClient(clientId, 'kicked');
    }, 45);
  }

  setPhaseAndBroadcastGame(game: P2PGameSnapshot): void {
    if (this.closed) return;
    this.latestGameSnapshot = game;
    const nextPhase = game.status === 'ended' ? 'ended' : 'playing';
    if (this.room.phase !== nextPhase) {
      this.room = {
        ...this.room,
        phase: nextPhase,
        lobbySeq: this.room.lobbySeq + 1,
      };
      const lobbySnap = this.getRoomSnapshot();
      this.broadcastLobbyState();
      this.callbacks.onLobbyChange?.(lobbySnap);
    }
    this.broadcast({ type: 'game_state', game });
  }

  broadcastGameSnapshot(game: P2PGameSnapshot): void {
    if (this.closed) return;
    this.latestGameSnapshot = game;
    if (game.status === 'ended' && this.room.phase !== 'ended') {
      this.room = {
        ...this.room,
        phase: 'ended',
        lobbySeq: this.room.lobbySeq + 1,
      };
      this.callbacks.onLobbyChange?.(this.getRoomSnapshot());
    }
    this.broadcast({ type: 'game_state', game });
  }

  returnToLobby(): void {
    if (this.closed) return;
    this.latestGameSnapshot = null;
    this.room = {
      ...this.room,
      phase: 'lobby',
      lobbySeq: this.room.lobbySeq + 1,
    };
    const snap = this.getRoomSnapshot();
    this.broadcast({ type: 'return_to_lobby', lobby: snap });
    this.callbacks.onLobbyChange?.(snap);
  }

  closeRoom(reason = 'Host closed the room.'): void {
    if (this.closed) return;
    this.closed = true;
    if (this.pingMonitorTimer !== null) {
      globalThis.clearInterval(this.pingMonitorTimer);
      this.pingMonitorTimer = null;
    }

    const activeConns = Array.from(this.connectionsByClientId.values());
    for (const conn of activeConns) {
      this.sendToConn(conn, { type: 'room_closed', reason });
    }
    this.connectionsByClientId.clear();
    this.clientIdByPeerId.clear();
    this.lastSeenByClientId.clear();

    const peerToDestroy = this.peer;
    this.peer = null;

    globalThis.setTimeout(() => {
      for (const conn of activeConns) {
        try {
          conn.close();
        } catch {
          // ignore
        }
      }
      if (peerToDestroy) {
        try {
          peerToDestroy.destroy();
        } catch {
          // ignore
        }
      }
    }, 60);

    this.callbacks.onStatusChange?.('disconnected', reason);
  }
}

export interface P2PGuestCallbacks {
  onStatusChange?: (status: P2PConnectionStatus, note: string | null) => void;
  onJoinSuccess?: (
    playerId: string,
    lobby: P2PLobbySnapshot,
    initialGame: P2PGameSnapshot | null,
  ) => void;
  onJoinError?: (reason: P2PJoinRejectionReason | 'timeout' | 'network', message: string) => void;
  onLobbyChange?: (lobby: P2PLobbySnapshot) => void;
  onGameState?: (game: P2PGameSnapshot) => void;
  onReturnToLobby?: (lobby: P2PLobbySnapshot) => void;
  onHostDisconnected?: (reason: string) => void;
  onKicked?: (reason: string) => void;
  onPingUpdate?: (pingMs: number) => void;
}

export interface CreateGuestSessionParams {
  roomCode: string;
  username: string;
  skinId: string;
  password?: string;
  turnServers?: P2PIceServerConfig[];
  peerFactory?: PeerConstructor;
  callbacks: P2PGuestCallbacks;
}

/**
 * Guest WebRTC Client:
 * - Resolves host PeerJS ID from room code (`serpera-snake-room-<CODE>`)
 * - Connects directly over WebRTC DataChannel
 * - Performs explicit join handshake before signaling Join Successful
 * - Handles Host Unavailable, Room Full, Wrong Password, Kicked, Host Disconnected, and Reconnection
 */
export class P2PGuestSession {
  readonly clientId: string;
  readonly roomCode: string;
  private readonly username: string;
  private readonly skinId: string;
  private readonly password: string;
  private readonly turnServers: P2PIceServerConfig[];
  private readonly peerFactory: PeerConstructor;
  private readonly callbacks: P2PGuestCallbacks;

  private peer: PeerLikeInstance | null = null;
  private conn: PeerLikeDataConnection | null = null;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastPongAt = 0;
  private inputSeq = 0;
  private joined = false;
  private destroyed = false;
  private terminalReason: string | null = null;
  private reconnectAttempts = 0;

  constructor(params: CreateGuestSessionParams) {
    this.clientId = createClientId();
    this.roomCode = normalizeRoomCode(params.roomCode);
    this.username = params.username;
    this.skinId = params.skinId;
    this.password = (params.password ?? '').trim();
    this.turnServers = params.turnServers ?? [];
    this.peerFactory = params.peerFactory ?? defaultPeerFactory;
    this.callbacks = params.callbacks;
  }

  connect(): void {
    if (this.destroyed) return;
    if (!isValidRoomCode(this.roomCode)) {
      const msg = 'Enter a valid 6-character alphanumeric room code.';
      this.callbacks.onStatusChange?.('error', msg);
      this.callbacks.onJoinError?.('invalid_request', msg);
      return;
    }

    this.terminalReason = null;
    this.joined = false;
    this.openConnectionAttempt();
  }

  retry(): void {
    if (this.destroyed) return;
    this.cleanupConnectionOnly();
    this.reconnectAttempts = 0;
    this.connect();
  }

  private clearTimers(): void {
    if (this.connectTimer !== null) {
      globalThis.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.handshakeTimer !== null) {
      globalThis.clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
    }
    if (this.pingTimer !== null) {
      globalThis.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private cleanupConnectionOnly(): void {
    this.clearTimers();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }

  private openConnectionAttempt(): void {
    if (this.destroyed) return;
    this.clearTimers();

    const hostPeerId = roomCodeToPeerId(this.roomCode);
    this.callbacks.onStatusChange?.(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting',
      this.reconnectAttempts > 0
        ? `Reconnecting to room ${this.roomCode} (${this.reconnectAttempts}/${P2P_MAX_RECONNECT_ATTEMPTS})...`
        : `Connecting to room ${this.roomCode} via WebRTC...`,
    );

    const peer = this.peerFactory(undefined, buildPeerOptions(this.turnServers));
    this.peer = peer;

    const scheduleConnectTimeout = (timeoutMs: number) => {
      if (this.connectTimer !== null) {
        globalThis.clearTimeout(this.connectTimer);
      }
      this.connectTimer = globalThis.setTimeout(() => {
        if (this.destroyed || this.joined || this.peer !== peer) return;
        const msg = `Host Unavailable — Timed out connecting to room ${this.roomCode}.`;
        this.cleanupConnectionOnly();
        this.callbacks.onStatusChange?.('error', msg);
        this.callbacks.onJoinError?.('host_unavailable', msg);
      }, timeoutMs);
    };

    scheduleConnectTimeout(P2P_CONNECT_TIMEOUT_MS);

    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      scheduleConnectTimeout(P2P_CONNECT_TIMEOUT_MS);
      const conn = peer.connect(hostPeerId, {
        reliable: true,
        serialization: 'json',
      });
      this.conn = conn;

      conn.on('open', () => {
        if (this.destroyed || this.conn !== conn) return;
        if (this.connectTimer !== null) {
          globalThis.clearTimeout(this.connectTimer);
          this.connectTimer = null;
        }

        const pc = conn.peerConnection;
        if (pc && typeof pc.addEventListener === 'function') {
          pc.addEventListener('iceconnectionstatechange', () => {
            if (this.destroyed || this.conn !== conn) return;
            if (
              (pc.iceConnectionState === 'failed' ||
                pc.iceConnectionState === 'closed') &&
              this.joined &&
              !this.terminalReason
            ) {
              this.handleUnexpectedDrop('WebRTC connection lost (Host Disconnected).');
            }
          });
        }

        this.handshakeTimer = globalThis.setTimeout(() => {
          if (this.destroyed || this.joined || this.conn !== conn) return;
          const msg = 'Host Unavailable — Handshake timed out before host responded.';
          this.cleanupConnectionOnly();
          this.callbacks.onStatusChange?.('error', msg);
          this.callbacks.onJoinError?.('timeout', msg);
        }, P2P_HANDSHAKE_TIMEOUT_MS);

        const req: P2PClientToHostMessage = {
          type: 'join_request',
          clientId: this.clientId,
          username: this.username,
          skinId: this.skinId,
          roomCode: this.roomCode,
          password: this.password,
        };
        conn.send(req);
      });

      conn.on('data', (raw: unknown) => {
        if (this.destroyed || this.conn !== conn) return;
        if (!isP2PHostToClientMessage(raw)) return;
        this.handleHostMessage(raw);
      });

      conn.on('close', () => {
        if (this.destroyed || this.conn !== conn) return;
        if (this.terminalReason) return;
        if (this.joined) {
          this.handleUnexpectedDrop('Host Disconnected.');
        } else {
          this.clearTimers();
          const msg = `Host Unavailable — Connection to room ${this.roomCode} closed.`;
          this.cleanupConnectionOnly();
          this.callbacks.onStatusChange?.('error', msg);
          this.callbacks.onJoinError?.('host_unavailable', msg);
        }
      });

      conn.on('error', () => {
        if (this.destroyed || this.conn !== conn) return;
        if (!this.joined) {
          const msg = `Host Unavailable — WebRTC DataChannel failed for room ${this.roomCode}.`;
          this.cleanupConnectionOnly();
          this.callbacks.onStatusChange?.('error', msg);
          this.callbacks.onJoinError?.('host_unavailable', msg);
        } else if (!this.terminalReason) {
          this.handleUnexpectedDrop('Host Disconnected.');
        }
      });
    });

    peer.on('error', (err: { type?: string; message?: string }) => {
      if (this.destroyed || this.peer !== peer) return;
      if (err?.type === 'peer-unavailable') {
        const msg = `Host Unavailable — Room ${this.roomCode} does not exist or the host is offline.`;
        this.cleanupConnectionOnly();
        this.callbacks.onStatusChange?.('error', msg);
        this.callbacks.onJoinError?.('host_unavailable', msg);
        return;
      }
      if (!this.joined) {
        const msg =
          err?.type === 'network' || err?.type === 'server-error' || err?.type === 'socket-error'
            ? 'Network error contacting PeerJS signaling server. Retry in a moment.'
            : err?.message || `Unable to join room ${this.roomCode}.`;
        this.cleanupConnectionOnly();
        this.callbacks.onStatusChange?.('error', msg);
        this.callbacks.onJoinError?.('network', msg);
      } else if (!this.terminalReason) {
        this.handleUnexpectedDrop('Host Disconnected.');
      }
    });
  }

  private handleHostMessage(msg: P2PHostToClientMessage): void {
    switch (msg.type) {
      case 'join_accepted': {
        if (this.handshakeTimer !== null) {
          globalThis.clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
        }
        this.joined = true;
        this.reconnectAttempts = 0;
        this.lastPongAt = Date.now();
        this.startHeartbeat();
        this.callbacks.onStatusChange?.('connected', `Connected to ${msg.lobby.room.roomName}`);
        this.callbacks.onJoinSuccess?.(msg.assignedPlayerId, msg.lobby, msg.game);
        break;
      }
      case 'join_rejected': {
        this.terminalReason = msg.message;
        this.cleanupConnectionOnly();
        this.callbacks.onStatusChange?.('error', msg.message);
        this.callbacks.onJoinError?.(msg.reason, msg.message);
        break;
      }
      case 'lobby_state': {
        this.callbacks.onLobbyChange?.(msg.lobby);
        break;
      }
      case 'game_state': {
        this.callbacks.onGameState?.(msg.game);
        break;
      }
      case 'return_to_lobby': {
        this.callbacks.onReturnToLobby?.(msg.lobby);
        break;
      }
      case 'kicked': {
        this.terminalReason = msg.reason;
        this.cleanupConnectionOnly();
        this.callbacks.onStatusChange?.('disconnected', msg.reason);
        this.callbacks.onKicked?.(msg.reason);
        break;
      }
      case 'room_closed': {
        this.terminalReason = msg.reason;
        this.cleanupConnectionOnly();
        this.callbacks.onStatusChange?.('disconnected', msg.reason);
        this.callbacks.onHostDisconnected?.(msg.reason);
        break;
      }
      case 'pong': {
        this.lastPongAt = Date.now();
        const rtt = Math.max(1, this.lastPongAt - msg.sentAt);
        this.callbacks.onPingUpdate?.(rtt);
        break;
      }
    }
  }

  private startHeartbeat(): void {
    if (this.pingTimer !== null) {
      globalThis.clearInterval(this.pingTimer);
    }
    this.lastPongAt = Date.now();
    this.pingTimer = globalThis.setInterval(() => {
      if (this.destroyed || !this.conn || !this.conn.open) return;
      if (Date.now() - this.lastPongAt > P2P_HEARTBEAT_TIMEOUT_MS) {
        this.handleUnexpectedDrop('Host Disconnected (connection timed out).');
        return;
      }
      try {
        this.conn.send({
          type: 'ping',
          clientId: this.clientId,
          sentAt: Date.now(),
        } satisfies P2PClientToHostMessage);
      } catch {
        // ignore
      }
    }, P2P_PING_INTERVAL_MS);
  }

  private handleUnexpectedDrop(reason: string): void {
    if (this.destroyed || this.terminalReason) return;
    if (this.reconnectAttempts < P2P_MAX_RECONNECT_ATTEMPTS) {
      this.reconnectAttempts += 1;
      this.joined = false;
      this.cleanupConnectionOnly();
      globalThis.setTimeout(() => {
        if (!this.destroyed && !this.terminalReason) {
          this.openConnectionAttempt();
        }
      }, 650);
      return;
    }

    this.terminalReason = reason;
    this.cleanupConnectionOnly();
    this.callbacks.onStatusChange?.('disconnected', reason);
    this.callbacks.onHostDisconnected?.(reason);
  }

  sendInput(direction: Direction): boolean {
    if (this.destroyed || !this.joined || !this.conn || !this.conn.open) {
      return false;
    }
    this.inputSeq += 1;
    try {
      this.conn.send({
        type: 'player_input',
        clientId: this.clientId,
        seq: this.inputSeq,
        direction,
      } satisfies P2PClientToHostMessage);
      return true;
    } catch {
      return false;
    }
  }

  leaveRoom(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.terminalReason = 'Left room.';
    if (this.conn && this.conn.open) {
      try {
        this.conn.send({
          type: 'leave_room',
          clientId: this.clientId,
        } satisfies P2PClientToHostMessage);
      } catch {
        // ignore
      }
    }
    globalThis.setTimeout(() => {
      this.cleanupConnectionOnly();
    }, 45);
  }
}

export type P2PPeerConnectionType = DataConnection;
