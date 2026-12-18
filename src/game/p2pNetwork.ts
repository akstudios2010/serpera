import Peer, { type DataConnection, type PeerOptions } from 'peerjs';
import {
  addPlayerToHostRoom,
  createHostRoomState,
  decodeP2PCompactSnapshot,
  encodeP2PCompactSnapshot,
  removePlayerFromHostRoom,
  renameHostRoom,
  toLobbySnapshot,
  validateHostJoinRequest,
  type HostRoomState,
} from './p2pEngine';
import {
  createGuestPeerId,
  createPeerJSConfig,
  generateP2PRoomCode,
  isP2PClientToHostMessage,
  isP2PHostToClientMessage,
  isValidRoomCode,
  normalizeRoomCode,
  P2P_CONNECT_TIMEOUT_MS,
  P2P_DATA_CHANNEL_HIGH_WATER_BYTES,
  P2P_HANDSHAKE_TIMEOUT_MS,
  P2P_HEARTBEAT_TIMEOUT_MS,
  P2P_HOST_REGISTER_TIMEOUT_MS,
  P2P_KEYFRAME_INTERVAL,
  P2P_MAX_RECONNECT_ATTEMPTS,
  P2P_PING_INTERVAL_MS,
  parseTurnServersEnv,
  roomCodeToPeerId,
  shouldApplyP2PStateUpdate,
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
  readonly dataChannel?: { readonly bufferedAmount?: number } | null;
  send(data: unknown): void;
  close(): void;
  on(event: string, listener: (...args: any[]) => void): unknown;
}

export interface PeerLikeInstance {
  readonly id: string;
  readonly open?: boolean;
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
      iceCandidatePoolSize: 4,
    },
  };
}

export interface P2PHostCallbacks {
  onStatusChange?: (status: P2PConnectionStatus, note: string | null) => void;
  onRoomReady?: (lobby: P2PLobbySnapshot, registeredPeerId: string) => void;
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
 * - Registers the exact 6-character uppercase room code as the Host's PeerJS ID
 * - Marks the room available ONLY after PeerJS 'open' confirms signaling registration
 * - Accepts up to (maxPlayers - 1) guest DataConnections (hard cap 10 players total)
 * - Validates join handshakes (code, optional password, capacity, duplicates)
 * - Monitors ICE, PeerConnection, and DataChannel states continuously
 */
export class P2PHostSession {
  readonly hostId: string;
  private peer: PeerLikeInstance | null = null;
  private room: HostRoomState;
  private latestGameSnapshot: P2PGameSnapshot | null = null;
  private lastEncodedFullSnapshot: P2PGameSnapshot | null = null;
  private broadcastCounter = 0;
  private peersNeedingKeyframe = new Set<string>();
  private connectionsByClientId = new Map<string, PeerLikeDataConnection>();
  private clientIdByPeerId = new Map<string, string>();
  private lastSeenByClientId = new Map<string, number>();
  private pingMonitorTimer: ReturnType<typeof setInterval> | null = null;
  private registerTimer: ReturnType<typeof setTimeout> | null = null;
  private registered = false;
  private closed = false;
  private codeAttempts = 0;
  private readonly maxCodeAttempts = 5;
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

  getRegisteredPeerId(): string | null {
    return this.registered && this.peer ? this.peer.id : null;
  }

  isRoomAvailable(): boolean {
    return Boolean(
      !this.closed &&
        this.registered &&
        this.peer &&
        !this.peer.destroyed &&
        !this.peer.disconnected,
    );
  }

  start(): void {
    if (this.closed) return;
    this.initPeerWithCurrentCode();
  }

  private clearRegisterTimer(): void {
    if (this.registerTimer !== null) {
      globalThis.clearTimeout(this.registerTimer);
      this.registerTimer = null;
    }
  }

  private initPeerWithCurrentCode(): void {
    if (this.closed) return;
    this.registered = false;
    this.codeAttempts += 1;
    this.clearRegisterTimer();
    this.callbacks.onStatusChange?.(
      'connecting',
      'Registering room code on PeerJS signaling...',
    );

    let peerId: string;
    try {
      peerId = roomCodeToPeerId(this.room.roomCode);
    } catch {
      this.room = { ...this.room, roomCode: generateP2PRoomCode() };
      peerId = roomCodeToPeerId(this.room.roomCode);
    }

    const peer = this.peerFactory(peerId, buildPeerOptions(this.turnServers));
    this.peer = peer;

    this.registerTimer = globalThis.setTimeout(() => {
      if (this.closed || this.registered || this.peer !== peer) return;
      try {
        peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
      const msg =
        'PeerJS signaling unavailable — timed out registering room. Check your internet connection and retry.';
      this.callbacks.onStatusChange?.('error', msg);
      this.callbacks.onError?.(msg);
    }, P2P_HOST_REGISTER_TIMEOUT_MS);

    peer.on('open', (confirmedId?: string) => {
      if (this.closed || this.peer !== peer) return;
      this.clearRegisterTimer();
      const effectivePeerId = confirmedId || peer.id || peerId;
      if (peer.destroyed || peer.disconnected || !effectivePeerId) {
        const msg =
          'PeerJS signaling failed to confirm host registration. Please try again.';
        this.callbacks.onStatusChange?.('error', msg);
        this.callbacks.onError?.(msg);
        return;
      }

      const firstReady = !this.registered;
      this.registered = true;
      const snap = this.getRoomSnapshot();
      this.callbacks.onStatusChange?.(
        'connected',
        `Room ${this.room.roomCode} registered via PeerJS (${effectivePeerId})`,
      );
      if (firstReady) {
        this.callbacks.onRoomReady?.(snap, effectivePeerId);
      }
      this.callbacks.onLobbyChange?.(snap);
      this.startConnectionMonitor();
    });

    peer.on('connection', (conn: PeerLikeDataConnection) => {
      if (this.closed || !this.registered || this.peer !== peer) {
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
        const msg = 'PeerJS signaling disconnected and could not reconnect.';
        this.callbacks.onStatusChange?.('error', msg);
        this.callbacks.onError?.(msg);
      }
    });

    peer.on('close', () => {
      if (this.closed || this.peer !== peer) return;
      this.clearRegisterTimer();
      this.registered = false;
      this.closed = true;
      if (this.pingMonitorTimer !== null) {
        globalThis.clearInterval(this.pingMonitorTimer);
        this.pingMonitorTimer = null;
      }
      const msg = 'Host signaling connection closed.';
      this.callbacks.onStatusChange?.('disconnected', msg);
      this.callbacks.onError?.(msg);
    });

    peer.on('error', (err: { type?: string; message?: string }) => {
      if (this.closed || this.peer !== peer) return;
      if (err?.type === 'unavailable-id') {
        this.clearRegisterTimer();
        this.registered = false;
        if (this.codeAttempts < this.maxCodeAttempts) {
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
        const dupMsg =
          'Duplicate room ID — could not allocate a unique room code on PeerJS. Please try again.';
        this.callbacks.onStatusChange?.('error', dupMsg);
        this.callbacks.onError?.(dupMsg);
        return;
      }

      // Transient per-connection WebRTC ICE candidate races should not invalidate an already-registered room.
      if (err?.type === 'webrtc' && this.registered && !peer.disconnected && !peer.destroyed) {
        return;
      }

      this.clearRegisterTimer();
      const message =
        err?.type === 'network' ||
        err?.type === 'server-error' ||
        err?.type === 'socket-error' ||
        err?.type === 'socket-closed'
          ? 'PeerJS signaling unavailable — check your internet connection and retry.'
          : err?.type === 'browser-incompatible'
            ? 'WebRTC is not supported in this browser.'
            : err?.message || 'PeerJS host error.';

      if (!this.registered) {
        try {
          peer.destroy();
        } catch {
          // ignore
        }
        this.peer = null;
      }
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
    let iceMonitorAttached = false;

    const handshakeTimeout = globalThis.setTimeout(() => {
      if (!handshakeCompleted && !this.closed) {
        try {
          conn.close();
        } catch {
          // ignore
        }
      }
    }, P2P_HANDSHAKE_TIMEOUT_MS);

    const monitorPeerConnection = () => {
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
          } else if (!handshakeCompleted) {
            globalThis.clearTimeout(handshakeTimeout);
            try {
              conn.close();
            } catch {
              // ignore
            }
          }
        }
      });

      pc.addEventListener('connectionstatechange', () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          if (assignedClientId) {
            this.dropClient(assignedClientId, 'disconnected');
          }
        }
      });
    };

    // Monitor immediately when connection offer arrives (before DataChannel opens)
    monitorPeerConnection();

    conn.on('iceStateChanged', (iceState: string) => {
      if (iceState === 'failed' || iceState === 'closed') {
        if (assignedClientId) {
          this.dropClient(assignedClientId, 'disconnected');
        }
      }
    });

    conn.on('open', () => {
      monitorPeerConnection();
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
      } else if (raw.type === 'request_keyframe') {
        if (this.latestGameSnapshot && !this.closed) {
          const kfWire = encodeP2PCompactSnapshot(
            this.latestGameSnapshot,
            this.lastEncodedFullSnapshot,
            true,
          );
          this.peersNeedingKeyframe.delete(assignedClientId);
          this.sendToConn(conn, { type: 'game_delta', game: kfWire });
        }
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
    this.peersNeedingKeyframe.delete(clientId);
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

  getNetworkMetrics(): { playerCount: number; maxBufferedBytes: number } {
    let maxBufferedBytes = 0;
    for (const conn of this.connectionsByClientId.values()) {
      const b = conn.dataChannel?.bufferedAmount ?? 0;
      if (b > maxBufferedBytes) maxBufferedBytes = b;
    }
    return {
      playerCount: this.room.players.length,
      maxBufferedBytes,
    };
  }

  private broadcastCompactGameState(
    game: P2PGameSnapshot,
    forceKeyframe = false,
  ): void {
    if (this.connectionsByClientId.size === 0) {
      this.lastEncodedFullSnapshot = game;
      return;
    }
    this.broadcastCounter += 1;
    const periodicKeyframe =
      forceKeyframe ||
      !this.lastEncodedFullSnapshot ||
      game.status === 'ended' ||
      this.broadcastCounter % P2P_KEYFRAME_INTERVAL === 0;

    const wire = encodeP2PCompactSnapshot(
      game,
      this.lastEncodedFullSnapshot,
      periodicKeyframe,
      game.sentAt,
    );
    let keyframeMsg: P2PHostToClientMessage | null =
      periodicKeyframe ? { type: 'game_delta', game: wire } : null;
    const deltaMsg: P2PHostToClientMessage = { type: 'game_delta', game: wire };

    for (const [clientId, conn] of this.connectionsByClientId.entries()) {
      if (!conn.open) continue;
      const buffered = conn.dataChannel?.bufferedAmount ?? 0;
      if (
        !periodicKeyframe &&
        game.events.length === 0 &&
        buffered > P2P_DATA_CHANNEL_HIGH_WATER_BYTES
      ) {
        // Skip only this congested peer so healthy peers never stall; resync via keyframe once drained.
        this.peersNeedingKeyframe.add(clientId);
        continue;
      }
      if (!periodicKeyframe && this.peersNeedingKeyframe.has(clientId)) {
        if (!keyframeMsg) {
          keyframeMsg = {
            type: 'game_delta',
            game: encodeP2PCompactSnapshot(
              game,
              this.lastEncodedFullSnapshot,
              true,
              game.sentAt,
            ),
          };
        }
        this.peersNeedingKeyframe.delete(clientId);
        this.sendToConn(conn, keyframeMsg);
      } else {
        this.peersNeedingKeyframe.delete(clientId);
        this.sendToConn(conn, deltaMsg);
      }
    }

    this.lastEncodedFullSnapshot = game;
  }

  setPhaseAndBroadcastGame(game: P2PGameSnapshot): void {
    if (this.closed) return;
    this.latestGameSnapshot = game;
    this.broadcastCounter = 0;
    this.lastEncodedFullSnapshot = null;
    this.peersNeedingKeyframe.clear();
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
    this.broadcastCompactGameState(game, true);
  }

  broadcastGameSnapshot(game: P2PGameSnapshot, forceKeyframe = false): void {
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
    this.broadcastCompactGameState(game, forceKeyframe);
  }

  returnToLobby(): void {
    if (this.closed) return;
    this.latestGameSnapshot = null;
    this.lastEncodedFullSnapshot = null;
    this.broadcastCounter = 0;
    this.peersNeedingKeyframe.clear();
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
    this.registered = false;
    this.clearRegisterTimer();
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
 * - Generates a unique Guest PeerJS ID and connects to PeerJS signaling
 * - Connects directly to the Host's exact 6-character room code PeerJS ID
 * - Monitors ICE, PeerConnection, and DataChannel states from connection creation onward
 * - Performs explicit join_request/join_accepted handshake before signaling Join Successful
 */
export class P2PGuestSession {
  readonly clientId: string;
  readonly guestPeerId: string;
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
  private lastSentInputDir: Direction | null = null;
  private lastSentInputAt = 0;
  private lastDecodedGameSnapshot: P2PGameSnapshot | null = null;
  private lastKeyframeRequestAt = 0;
  private joined = false;
  private destroyed = false;
  private terminalReason: string | null = null;
  private reconnectAttempts = 0;

  constructor(params: CreateGuestSessionParams) {
    this.clientId = createClientId();
    this.guestPeerId = createGuestPeerId();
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

  private failBeforeJoin(
    reason: P2PJoinRejectionReason | 'timeout' | 'network',
    message: string,
  ): void {
    if (this.destroyed || this.joined) return;
    this.cleanupConnectionOnly();
    this.callbacks.onStatusChange?.('error', message);
    this.callbacks.onJoinError?.(reason, message);
  }

  private openConnectionAttempt(): void {
    if (this.destroyed) return;
    this.clearTimers();

    const hostPeerId = roomCodeToPeerId(this.roomCode);
    this.callbacks.onStatusChange?.(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting',
      this.reconnectAttempts > 0
        ? `Reconnecting to room ${this.roomCode} (${this.reconnectAttempts}/${P2P_MAX_RECONNECT_ATTEMPTS})...`
        : `Registering client with PeerJS signaling...`,
    );

    const peer = this.peerFactory(this.guestPeerId, buildPeerOptions(this.turnServers));
    this.peer = peer;

    let signalingOpened = false;

    const scheduleTimeout = (timeoutMs: number, buildTimeoutMessage: () => string) => {
      if (this.connectTimer !== null) {
        globalThis.clearTimeout(this.connectTimer);
      }
      this.connectTimer = globalThis.setTimeout(() => {
        if (this.destroyed || this.joined || this.peer !== peer) return;
        this.failBeforeJoin('timeout', buildTimeoutMessage());
      }, timeoutMs);
    };

    scheduleTimeout(
      P2P_HOST_REGISTER_TIMEOUT_MS,
      () =>
        `PeerJS signaling unavailable — timed out connecting to signaling server for room ${this.roomCode}.`,
    );

    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      signalingOpened = true;
      this.callbacks.onStatusChange?.(
        this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting',
        `Connecting over WebRTC to room ${this.roomCode}...`,
      );

      scheduleTimeout(P2P_CONNECT_TIMEOUT_MS, () => {
        const pc = this.conn?.peerConnection;
        const iceState = pc?.iceConnectionState;
        if (iceState === 'checking' || iceState === 'new') {
          return `WebRTC ICE negotiation timed out connecting to room ${this.roomCode}. Host may be behind a strict NAT/firewall or offline.`;
        }
        return `Host Unavailable — Timed out establishing WebRTC DataChannel to room ${this.roomCode}.`;
      });

      const conn = peer.connect(hostPeerId, {
        reliable: true,
      });
      this.conn = conn;

      const handleIceOrPeerFailure = (kind: 'ice' | 'peer') => {
        if (this.destroyed || this.conn !== conn) return;
        if (!this.joined) {
          const msg =
            kind === 'ice'
              ? `ICE connection failed connecting to room ${this.roomCode} — direct P2P traversal could not be established.`
              : `WebRTC connection failed connecting to room ${this.roomCode}.`;
          this.failBeforeJoin('network', msg);
        } else if (!this.terminalReason) {
          this.handleUnexpectedDrop('WebRTC connection lost (Host Disconnected).');
        }
      };

      const pc = conn.peerConnection;
      if (pc && typeof pc.addEventListener === 'function') {
        pc.addEventListener('iceconnectionstatechange', () => {
          if (this.destroyed || this.conn !== conn) return;
          if (pc.iceConnectionState === 'failed') {
            handleIceOrPeerFailure('ice');
          } else if (pc.iceConnectionState === 'closed' && this.joined && !this.terminalReason) {
            this.handleUnexpectedDrop('WebRTC connection closed (Host Disconnected).');
          }
        });
        pc.addEventListener('connectionstatechange', () => {
          if (this.destroyed || this.conn !== conn) return;
          if (pc.connectionState === 'failed') {
            handleIceOrPeerFailure('peer');
          } else if (pc.connectionState === 'closed' && this.joined && !this.terminalReason) {
            this.handleUnexpectedDrop('WebRTC connection closed (Host Disconnected).');
          }
        });
      }

      conn.on('iceStateChanged', (iceState: string) => {
        if (this.destroyed || this.conn !== conn) return;
        if (iceState === 'failed') {
          handleIceOrPeerFailure('ice');
        } else if (iceState === 'closed' && this.joined && !this.terminalReason) {
          this.handleUnexpectedDrop('ICE connection closed (Host Disconnected).');
        }
      });

      conn.on('open', () => {
        if (this.destroyed || this.conn !== conn) return;
        if (this.connectTimer !== null) {
          globalThis.clearTimeout(this.connectTimer);
          this.connectTimer = null;
        }

        this.callbacks.onStatusChange?.(
          'connecting',
          `WebRTC connected — verifying room ${this.roomCode} handshake...`,
        );

        this.handshakeTimer = globalThis.setTimeout(() => {
          if (this.destroyed || this.joined || this.conn !== conn) return;
          this.failBeforeJoin(
            'timeout',
            `Host Unavailable — Handshake timed out before host of room ${this.roomCode} responded.`,
          );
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
          this.failBeforeJoin(
            'host_unavailable',
            `Host Unavailable — Connection to room ${this.roomCode} closed before handshake completed.`,
          );
        }
      });

      conn.on('error', (err?: { type?: string; message?: string }) => {
        if (this.destroyed || this.conn !== conn) return;
        if (!this.joined) {
          const detail = err?.message ? ` (${err.message})` : '';
          this.failBeforeJoin(
            'network',
            `WebRTC connection failed for room ${this.roomCode}${detail}.`,
          );
        } else if (!this.terminalReason) {
          this.handleUnexpectedDrop('Host Disconnected.');
        }
      });
    });

    peer.on('close', () => {
      if (this.destroyed || this.peer !== peer) return;
      if (!this.joined && !this.terminalReason) {
        this.failBeforeJoin(
          'network',
          'PeerJS signaling connection closed before joining room.',
        );
      }
    });

    peer.on('error', (err: { type?: string; message?: string }) => {
      if (this.destroyed || this.peer !== peer) return;
      if (err?.type === 'peer-unavailable') {
        this.failBeforeJoin(
          'host_unavailable',
          `Host not registered or offline — Room ${this.roomCode} does not exist.`,
        );
        return;
      }
      if (!this.joined) {
        const msg =
          err?.type === 'network' ||
          err?.type === 'server-error' ||
          err?.type === 'socket-error' ||
          err?.type === 'socket-closed'
            ? 'PeerJS signaling unavailable — check your internet connection and retry.'
            : err?.type === 'browser-incompatible'
              ? 'WebRTC is not supported in this browser.'
              : err?.type === 'webrtc'
                ? `WebRTC connection failed connecting to room ${this.roomCode}.`
                : signalingOpened
                  ? err?.message || `Unable to connect to room ${this.roomCode}.`
                  : `PeerJS signaling error: ${err?.message || 'Unable to register client.'}`;
        this.failBeforeJoin('network', msg);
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
        this.lastDecodedGameSnapshot = msg.game;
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
        const prev = this.lastDecodedGameSnapshot;
        if (
          prev &&
          !shouldApplyP2PStateUpdate(prev.tick, prev.seq, msg.game.tick, msg.game.seq)
        ) {
          break;
        }
        this.lastDecodedGameSnapshot = msg.game;
        this.callbacks.onGameState?.(msg.game);
        break;
      }
      case 'game_delta': {
        const prev = this.lastDecodedGameSnapshot;
        if (
          prev &&
          !shouldApplyP2PStateUpdate(prev.tick, prev.seq, msg.game.tick, msg.game.seq)
        ) {
          break;
        }
        const decoded = decodeP2PCompactSnapshot(msg.game, prev);
        if (decoded.needsKeyframe || !decoded.snapshot) {
          const now = Date.now();
          if (now - this.lastKeyframeRequestAt > 250 && this.conn?.open) {
            this.lastKeyframeRequestAt = now;
            try {
              this.conn.send({
                type: 'request_keyframe',
                clientId: this.clientId,
                lastSeq: prev?.seq ?? 0,
              } satisfies P2PClientToHostMessage);
            } catch {
              // ignore
            }
          }
          break;
        }
        this.lastDecodedGameSnapshot = decoded.snapshot;
        this.callbacks.onGameState?.(decoded.snapshot);
        break;
      }
      case 'return_to_lobby': {
        this.lastDecodedGameSnapshot = null;
        this.lastSentInputDir = null;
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
    const now = Date.now();
    if (this.lastSentInputDir === direction && now - this.lastSentInputAt < 35) {
      return false;
    }
    this.lastSentInputDir = direction;
    this.lastSentInputAt = now;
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
