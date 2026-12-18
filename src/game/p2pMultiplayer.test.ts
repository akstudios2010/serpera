import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPlayerToHostRoom,
  advanceP2PGameState,
  createHostRoomState,
  createInitialP2PGameState,
  decodeP2PCompactSnapshot,
  deduplicatePlayerName,
  disconnectP2PPlayer,
  encodeP2PCompactSnapshot,
  endP2PGameState,
  enqueueP2PPlayerDirection,
  P2P_ARENA_COLS,
  P2P_ARENA_ROWS,
  p2pSnapshotToRenderState,
  toLobbySnapshot,
  toP2PGameSnapshot,
  validateHostJoinRequest,
} from './p2pEngine';
import { P2PInterpolator } from './p2pInterpolator';
import {
  P2PGuestSession,
  P2PHostSession,
  type PeerConstructor,
  type PeerLikeDataConnection,
  type PeerLikeInstance,
} from './p2pNetwork';
import {
  computeAdaptiveBroadcastIntervalMs,
  createGuestPeerId,
  createPeerJSConfig,
  DEFAULT_STUN_ICE_SERVERS,
  generateP2PRoomCode,
  isP2PClientToHostMessage,
  isP2PHostToClientMessage,
  isValidRoomCode,
  MAX_P2P_PLAYERS,
  normalizeRoomCode,
  P2P_DATA_CHANNEL_HIGH_WATER_BYTES,
  P2P_FIXED_SIM_HZ,
  P2P_FIXED_SIM_TICK_MS,
  P2P_RESPAWN_DELAY_MS,
  P2P_SIM_TICK_MS,
  P2P_STATE_BROADCAST_MAX_MS,
  P2P_STATE_BROADCAST_MIN_MS,
  parseTurnServersEnv,
  roomCodeToPeerId,
  shouldApplyP2PStateUpdate,
} from './p2pProtocol';

// ---------- Protocol Tests ----------

test('p2pProtocol normalizes, validates, generates, and maps room codes directly to PeerJS IDs', () => {
  assert.equal(normalizeRoomCode(' ab-3x9q!! '), 'AB3X9Q');
  assert.equal(normalizeRoomCode('abcdef123'), 'ABCDEF');
  assert.equal(isValidRoomCode('AB3X9Q'), true);
  assert.equal(isValidRoomCode('ab3x9q'), false);
  assert.equal(isValidRoomCode('AB3X9'), false);

  const generated = generateP2PRoomCode();
  assert.equal(generated.length, 6);
  assert.equal(isValidRoomCode(generated), true);

  assert.equal(roomCodeToPeerId('ab3x9q'), 'AB3X9Q');
  assert.throws(() => roomCodeToPeerId('123'));

  const g1 = createGuestPeerId();
  const g2 = createGuestPeerId();
  assert.match(g1, /^sp-[a-z0-9]+$/i);
  assert.notEqual(g1, g2);
});

test('p2pProtocol PeerJS config includes public STUN servers and optional TURN servers', () => {
  const defaultCfg = createPeerJSConfig();
  assert.equal(defaultCfg.iceServers.length, DEFAULT_STUN_ICE_SERVERS.length);
  assert.equal(defaultCfg.iceServers[0]?.urls, 'stun:stun.l.google.com:19302');
  assert.equal(defaultCfg.turnServers, undefined);

  const withTurn = createPeerJSConfig([
    { urls: 'turn:turn.example.com:3478', username: 'u', credential: 'p' },
  ]);
  assert.equal(withTurn.iceServers.length, DEFAULT_STUN_ICE_SERVERS.length + 1);
  assert.equal(withTurn.turnServers?.length, 1);
});

test('p2pProtocol enforces monotonic seq and tick ordering for incoming snapshots', () => {
  assert.equal(shouldApplyP2PStateUpdate(10, 10, 11, 11), true);
  assert.equal(shouldApplyP2PStateUpdate(10, 10, 5, 11), true); // higher seq wins
  assert.equal(shouldApplyP2PStateUpdate(10, 10, 12, 9), false); // lower seq rejected
  assert.equal(shouldApplyP2PStateUpdate(10, 10, 11, 10), true); // equal seq, higher tick
  assert.equal(shouldApplyP2PStateUpdate(10, 10, 10, 10), false); // duplicate rejected
});

test('p2pProtocol wire message guards validate shapes safely', () => {
  assert.equal(
    isP2PClientToHostMessage({
      type: 'player_input',
      clientId: 'p1',
      seq: 2,
      direction: 'UP',
    }),
    true,
  );
  assert.equal(
    isP2PClientToHostMessage({
      type: 'player_input',
      clientId: 'p1',
      seq: 2,
      direction: 'DIAG',
    }),
    false,
  );
  assert.equal(
    isP2PHostToClientMessage({ type: 'room_closed', reason: 'Bye' }),
    true,
  );
  assert.equal(isP2PHostToClientMessage({ type: 'unknown' }), false);
});

// ---------- Authoritative Room & Game Engine Tests ----------

test('p2pEngine validates room password, capacity up to 10 players, duplicates, and deduplicates names', () => {
  let room = createHostRoomState({
    roomCode: 'AB3X9Q',
    roomName: '  Neon Arena  ',
    password: 'secret',
    maxPlayers: 20, // clamps to MAX_P2P_PLAYERS (10)
    roundSeconds: 90,
    hostId: 'host-1',
    hostName: 'Host',
    hostSkinId: 'acid-arcade',
  });
  assert.equal(room.maxPlayers, MAX_P2P_PLAYERS);
  assert.equal(room.roomName, 'Neon Arena');

  // Wrong password rejected
  const wrongPw = validateHostJoinRequest(room, {
    clientId: 'g-1',
    username: 'Guest',
    roomCode: 'AB3X9Q',
    password: 'bad',
  });
  assert.equal(wrongPw.ok, false);
  assert.equal(wrongPw.reason, 'wrong_password');

  // Duplicate name deduplicated
  assert.equal(deduplicatePlayerName('Host', room.players), 'Host #2');

  // Fill up to 10 players (1 host + 9 guests)
  for (let i = 1; i <= 9; i++) {
    const res = validateHostJoinRequest(room, {
      clientId: `g-${i}`,
      username: 'Player',
      roomCode: 'AB3X9Q',
      password: 'secret',
    });
    assert.equal(res.ok, true);
    room = addPlayerToHostRoom(room, {
      clientId: `g-${i}`,
      username: res.assignedName ?? 'Player',
      skinId: 'acid-arcade',
    });
  }
  assert.equal(room.players.length, 10);

  // 11th player rejected with room_full
  const fullRes = validateHostJoinRequest(room, {
    clientId: 'g-10',
    username: 'Extra',
    roomCode: 'AB3X9Q',
    password: 'secret',
  });
  assert.equal(fullRes.ok, false);
  assert.equal(fullRes.reason, 'room_full');

  // Duplicate client ID rejected (or capacity checked first; test explicit 3-slot room)
  const smallRoom = createHostRoomState({
    roomCode: 'CD4Y8Z',
    roomName: 'Small Room',
    maxPlayers: 3,
    hostId: 'host-1',
    hostName: 'Host',
    hostSkinId: 'acid-arcade',
  });
  const dup = validateHostJoinRequest(smallRoom, {
    clientId: 'host-1',
    username: 'Host',
    roomCode: 'CD4Y8Z',
    password: '',
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'duplicate_player');
  assert.equal(toLobbySnapshot(smallRoom).room.maxPlayers, 3);
});

test('p2pEngine rejects 180-degree reversal & stale inputSeq, advances ticks, and eats food', () => {
  let game = createInitialP2PGameState(
    [
      {
        id: 'p1',
        name: 'Host',
        skinId: 'acid-arcade',
        isHost: true,
        connected: true,
        joinedAt: 1,
        pingMs: 0,
      },
      {
        id: 'p2',
        name: 'Guest',
        skinId: 'acid-arcade',
        isHost: false,
        connected: true,
        joinedAt: 2,
        pingMs: 12,
      },
    ],
    {
      cols: P2P_ARENA_COLS,
      rows: P2P_ARENA_ROWS,
      roundSeconds: 60,
    },
  );

  const p1InitialDir = game.snakes[0].direction;
  const opposite =
    p1InitialDir === 'RIGHT'
      ? 'LEFT'
      : p1InitialDir === 'LEFT'
        ? 'RIGHT'
        : p1InitialDir === 'UP'
          ? 'DOWN'
          : 'UP';

  // Reject 180-degree reversal
  const afterReverse = enqueueP2PPlayerDirection(game, 'p1', opposite, 1);
  assert.equal(afterReverse.snakes[0].directionQueue.length, 0);

  // Accept valid perpendicular turn
  const perp = p1InitialDir === 'UP' || p1InitialDir === 'DOWN' ? 'RIGHT' : 'UP';
  game = enqueueP2PPlayerDirection(game, 'p1', perp, 5);
  assert.equal(game.snakes[0].directionQueue[0], perp);

  // Reject stale sequence <= 5
  const afterStale = enqueueP2PPlayerDirection(game, 'p1', 'DOWN', 3);
  assert.equal(afterStale.snakes[0].directionQueue.length, 1);

  // Place food right ahead of p1 after turn to verify eating + score + growth
  const head = game.snakes[0].segments[0];
  const dx = perp === 'RIGHT' ? 1 : 0;
  const dy = perp === 'UP' ? -1 : 0;
  game = {
    ...game,
    foods: [
      {
        id: 999,
        x: (head.x + dx + game.cols) % game.cols,
        y: (head.y + dy + game.rows) % game.rows,
        foodKind: 'apple',
        color: '#ef4444',
        highlightColor: '#fecaca',
      },
    ],
  };

  const stepped = advanceP2PGameState(game, P2P_SIM_TICK_MS + 1, () => 0.5);
  assert.equal(stepped.stepped, true);
  assert.equal(stepped.state.tick, 1);
  assert.equal(stepped.state.snakes[0].score, 1);
  assert.equal(stepped.state.snakes[0].segments.length, 5);
  assert.ok(stepped.events.some((e) => e.type === 'eat' && e.playerId === 'p1'));
});

test('p2pEngine resolves head-on/body collisions, respawns dead snakes, and declares winner or tie on round end', () => {
  let game = createInitialP2PGameState(
    [
      {
        id: 'p1',
        name: 'Alice',
        skinId: 'acid-arcade',
        isHost: true,
        connected: true,
        joinedAt: 1,
        pingMs: 0,
      },
      {
        id: 'p2',
        name: 'Bob',
        skinId: 'acid-arcade',
        isHost: false,
        connected: true,
        joinedAt: 2,
        pingMs: 15,
      },
    ],
    {
      cols: 20,
      rows: 16,
      roundSeconds: 60,
    },
  );

  // Remove spawn shields and position p2 heading directly into p1 body
  game = {
    ...game,
    snakes: [
      {
        ...game.snakes[0],
        shieldRemainingMs: 0,
        segments: [
          { x: 10, y: 8 },
          { x: 9, y: 8 },
          { x: 8, y: 8 },
          { x: 7, y: 8 },
        ],
        prevSegments: [
          { x: 9, y: 8 },
          { x: 8, y: 8 },
          { x: 7, y: 8 },
          { x: 6, y: 8 },
        ],
        direction: 'RIGHT',
        directionQueue: [],
      },
      {
        ...game.snakes[1],
        shieldRemainingMs: 0,
        segments: [
          { x: 9, y: 9 },
          { x: 9, y: 10 },
          { x: 9, y: 11 },
          { x: 9, y: 12 },
        ],
        prevSegments: [
          { x: 9, y: 10 },
          { x: 9, y: 11 },
          { x: 9, y: 12 },
          { x: 9, y: 13 },
        ],
        direction: 'UP',
        directionQueue: [],
      },
    ],
  };

  // p2 moves UP into (9, 8), which is p1's body segment!
  const hitRes = advanceP2PGameState(game, P2P_SIM_TICK_MS + 1, () => 0.4);
  const p2AfterHit = hitRes.state.snakes.find((s) => s.id === 'p2')!;
  const p1AfterHit = hitRes.state.snakes.find((s) => s.id === 'p1')!;
  assert.equal(p2AfterHit.alive, false);
  assert.equal(p2AfterHit.deaths, 1);
  assert.equal(p1AfterHit.kills, 1);

  // Advance until respawn delay expires
  let respawnState = hitRes.state;
  const stepsNeeded = Math.ceil((P2P_RESPAWN_DELAY_MS + 200) / 100);
  for (let i = 0; i < stepsNeeded; i++) {
    respawnState = advanceP2PGameState(respawnState, 100, () => 0.4).state;
  }
  const p2Respawned = respawnState.snakes.find((s) => s.id === 'p2')!;
  assert.equal(p2Respawned.alive, true);

  // Verify round timer expiration declares clear winner
  const endRes = advanceP2PGameState(
    { ...respawnState, remainingMs: 50 },
    100,
    () => 0.5,
  );
  assert.equal(endRes.state.status, 'ended');
  assert.equal(endRes.state.isTie, false);
  assert.equal(endRes.state.winnerId, 'p1');

  // Verify disconnect helper & snapshot render adapter
  const afterDc = disconnectP2PPlayer(hitRes.state, 'p2');
  assert.equal(afterDc.snakes.find((s) => s.id === 'p2')?.connected, false);
  const snap = toP2PGameSnapshot(afterDc, []);
  const renderMatch = p2pSnapshotToRenderState(snap, 'p2');
  assert.equal(renderMatch.snakes[0].id, 'p2'); // local player ordered first
  assert.equal(renderMatch.snakes[0].isBot, false);
  assert.equal(renderMatch.snakes[1].isBot, true);
});

// ---------- PeerJS Network Handshake & Room Lifecycle Tests ----------

type Listener = (...args: any[]) => void;

class MockDataConnection implements PeerLikeDataConnection {
  readonly peer: string;
  open = false;
  peerConnection = null;
  dataChannel: { bufferedAmount: number } | null = null;
  private listeners = new Map<string, Listener[]>();
  partner: MockDataConnection | null = null;
  sentMessages: unknown[] = [];

  constructor(remotePeerId: string) {
    this.peer = remotePeerId;
  }

  on(event: string, listener: Listener) {
    const arr = this.listeners.get(event) ?? [];
    arr.push(listener);
    this.listeners.set(event, arr);
    return this;
  }

  emit(event: string, ...args: any[]) {
    for (const fn of this.listeners.get(event) ?? []) {
      fn(...args);
    }
  }

  send(data: unknown) {
    if (!this.open || !this.partner || !this.partner.open) return;
    this.sentMessages.push(data);
    const cloned = JSON.parse(JSON.stringify(data));
    const partner = this.partner;
    queueMicrotask(() => {
      if (partner.open) {
        partner.emit('data', cloned);
      }
    });
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.emit('close');
    const partner = this.partner;
    if (partner && partner.open) {
      partner.open = false;
      queueMicrotask(() => partner.emit('close'));
    }
  }
}

class MockPeer implements PeerLikeInstance {
  readonly id: string;
  destroyed = false;
  disconnected = false;
  private listeners = new Map<string, Listener[]>();
  private hub: MockPeerHub;

  constructor(id: string | undefined, hub: MockPeerHub) {
    this.id = id ?? `auto-${hub.nextAutoId()}`;
    this.hub = hub;
    queueMicrotask(() => {
      if (this.destroyed) return;
      if (this.hub.peers.has(this.id)) {
        const err = Object.assign(new Error('ID taken'), { type: 'unavailable-id' });
        this.emit('error', err);
        return;
      }
      this.hub.peers.set(this.id, this);
      this.emit('open', this.id);
    });
  }

  on(event: string, listener: Listener) {
    const arr = this.listeners.get(event) ?? [];
    arr.push(listener);
    this.listeners.set(event, arr);
    return this;
  }

  emit(event: string, ...args: any[]) {
    for (const fn of this.listeners.get(event) ?? []) {
      fn(...args);
    }
  }

  connect(remotePeerId: string): PeerLikeDataConnection {
    const guestSide = new MockDataConnection(remotePeerId);
    queueMicrotask(() => {
      if (this.destroyed) return;
      const target = this.hub.peers.get(remotePeerId);
      if (!target || target.destroyed) {
        const err = Object.assign(new Error('Peer unavailable'), {
          type: 'peer-unavailable',
        });
        this.emit('error', err);
        return;
      }
      const hostSide = new MockDataConnection(this.id);
      guestSide.partner = hostSide;
      hostSide.partner = guestSide;
      target.emit('connection', hostSide);
      queueMicrotask(() => {
        hostSide.open = true;
        guestSide.open = true;
        hostSide.emit('open');
        guestSide.emit('open');
      });
    });
    return guestSide;
  }

  reconnect() {
    if (this.destroyed) return;
    this.disconnected = false;
    queueMicrotask(() => {
      if (this.destroyed) return;
      this.hub.peers.set(this.id, this);
      this.emit('open', this.id);
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.disconnected = true;
    if (this.hub.peers.get(this.id) === this) {
      this.hub.peers.delete(this.id);
    }
    this.emit('close');
  }
}

class MockPeerHub {
  peers = new Map<string, MockPeer>();
  private seq = 0;

  nextAutoId() {
    this.seq += 1;
    return this.seq;
  }

  createFactory(): PeerConstructor {
    return (id?: string) => new MockPeer(id, this);
  }
}

function flushMicrotasks(ms = 35): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test('p2pNetwork performs full PeerJS DataChannel handshake, password check, room cap, rename, kick, input, and close', async () => {
  const hub = new MockPeerHub();
  const peerFactory = hub.createFactory();

  let hostLobby = null as ReturnType<P2PHostSession['getRoomSnapshot']> | null;
  let roomReadyId = '';
  const receivedInputs: Array<{ playerId: string; dir: string; seq: number }> = [];
  const host = new P2PHostSession({
    roomName: 'Arena Alpha',
    username: 'HostOne',
    skinId: 'acid-arcade',
    password: 'pass',
    maxPlayers: 2,
    roundSeconds: 90,
    initialRoomCode: 'TEST99',
    peerFactory,
    callbacks: {
      onRoomReady: (_lobby, peerId) => {
        roomReadyId = peerId;
      },
      onLobbyChange: (lobby) => {
        hostLobby = lobby;
      },
      onPlayerInput: (playerId, dir, seq) => {
        receivedInputs.push({ playerId, dir, seq });
      },
    },
  });
  assert.equal(host.isRoomAvailable(), false);
  host.start();
  await flushMicrotasks();

  assert.equal(host.getRoomCode(), 'TEST99');
  assert.equal(roomReadyId, 'TEST99');
  assert.equal(host.isRoomAvailable(), true);
  assert.equal(host.getRoomSnapshot().players.length, 1);

  // 1. Offline room -> peer-unavailable -> Host not registered or offline
  let offlineError = '';
  const offlineGuest = new P2PGuestSession({
    roomCode: 'NOPE99',
    username: 'Lost',
    skinId: 'acid-arcade',
    peerFactory,
    callbacks: {
      onJoinError: (_reason, msg) => {
        offlineError = msg;
      },
    },
  });
  offlineGuest.connect();
  await flushMicrotasks();
  assert.match(offlineError, /Host not registered or offline/i);
  offlineGuest.leaveRoom();

  // 2. Wrong password rejected BEFORE join success
  let wrongPwError = '';
  let wrongPwJoined = false;
  const badPwGuest = new P2PGuestSession({
    roomCode: 'TEST99',
    username: 'Intruder',
    skinId: 'acid-arcade',
    password: 'wrong',
    peerFactory,
    callbacks: {
      onJoinSuccess: () => {
        wrongPwJoined = true;
      },
      onJoinError: (_reason, msg) => {
        wrongPwError = msg;
      },
    },
  });
  badPwGuest.connect();
  await flushMicrotasks();
  assert.equal(wrongPwJoined, false);
  assert.match(wrongPwError, /Wrong password/i);
  badPwGuest.leaveRoom();

  // 3. Valid guest completes WebRTC handshake
  let guest1Id = '';
  let guest1Lobby = null as ReturnType<P2PHostSession['getRoomSnapshot']> | null;
  let guest1DisconnectMsg = '';
  const guest1 = new P2PGuestSession({
    roomCode: 'TEST99',
    username: 'GuestOne',
    skinId: 'acid-arcade',
    password: 'pass',
    peerFactory,
    callbacks: {
      onJoinSuccess: (pid, lobby) => {
        guest1Id = pid;
        guest1Lobby = lobby;
      },
      onLobbyChange: (lobby) => {
        guest1Lobby = lobby;
      },
      onHostDisconnected: (reason) => {
        guest1DisconnectMsg = reason;
      },
    },
  });
  guest1.connect();
  await flushMicrotasks();

  assert.ok(guest1Id.length > 0);
  assert.equal(hostLobby?.players.length, 2);
  assert.equal(guest1Lobby?.players.length, 2);

  // 4. Third player rejected because maxPlayers = 2
  let fullError = '';
  const guest2 = new P2PGuestSession({
    roomCode: 'TEST99',
    username: 'GuestTwo',
    skinId: 'acid-arcade',
    password: 'pass',
    peerFactory,
    callbacks: {
      onJoinError: (_reason, msg) => {
        fullError = msg;
      },
    },
  });
  guest2.connect();
  await flushMicrotasks();
  assert.match(fullError, /Room is full/i);
  guest2.leaveRoom();

  // 5. Rename room replicates to guest
  host.renameRoom('Arena Prime');
  await flushMicrotasks();
  assert.equal(guest1Lobby?.room.roomName, 'Arena Prime');

  // 6. Guest input travels over DataChannel to Host
  guest1.sendInput('UP');
  await flushMicrotasks();
  assert.equal(receivedInputs.length, 1);
  assert.equal(receivedInputs[0].playerId, guest1Id);
  assert.equal(receivedInputs[0].dir, 'UP');

  // 7. Host closes room -> guest receives Host Disconnected notification
  host.closeRoom('Host ended the session.');
  await flushMicrotasks(100);
  assert.match(guest1DisconnectMsg, /Host ended the session/i);
  guest1.leaveRoom();
});

test('p2pNetwork host automatically rolls a new room code when PeerJS reports unavailable-id', async () => {
  const hub = new MockPeerHub();
  const peerFactory = hub.createFactory();

  const hostA = new P2PHostSession({
    roomName: 'First',
    username: 'Alice',
    skinId: 'acid-arcade',
    maxPlayers: 4,
    initialRoomCode: 'COLL12',
    peerFactory,
    callbacks: {},
  });
  hostA.start();
  await flushMicrotasks();

  const hostB = new P2PHostSession({
    roomName: 'Second',
    username: 'Bob',
    skinId: 'acid-arcade',
    maxPlayers: 4,
    initialRoomCode: 'COLL12', // collides with hostA!
    peerFactory,
    callbacks: {},
  });
  hostB.start();
  await flushMicrotasks(60);

  assert.equal(hostA.getRoomCode(), 'COLL12');
  assert.notEqual(hostB.getRoomCode(), 'COLL12');
  assert.equal(isValidRoomCode(hostB.getRoomCode()), true);

  hostA.closeRoom();
  hostB.closeRoom();
  await flushMicrotasks(80);
});

test('p2pProtocol parseTurnServersEnv safely parses optional TURN ICE JSON', () => {
  assert.deepEqual(parseTurnServersEnv(''), []);
  assert.deepEqual(parseTurnServersEnv('not-json'), []);
  assert.deepEqual(
    parseTurnServersEnv(
      JSON.stringify([
        { urls: 'turn:relay.example.com:3478', username: 'u', credential: 'p' },
        { invalid: true },
      ]),
    ),
    [{ urls: 'turn:relay.example.com:3478', username: 'u', credential: 'p' }],
  );
});

test('p2pEngine supports monotonic initialSeq across Play Again rounds and host kick removes guest', async () => {
  const round1 = createInitialP2PGameState(
    [
      {
        id: 'h1',
        name: 'Host',
        skinId: 'acid-arcade',
        isHost: true,
        connected: true,
        joinedAt: 1,
        pingMs: 0,
      },
    ],
    { roundSeconds: 60 },
  );
  const afterTicks = advanceP2PGameState(round1, P2P_SIM_TICK_MS * 2, () => 0.5).state;
  const round2 = createInitialP2PGameState(
    [
      {
        id: 'h1',
        name: 'Host',
        skinId: 'acid-arcade',
        isHost: true,
        connected: true,
        joinedAt: 1,
        pingMs: 0,
      },
    ],
    { roundSeconds: 60, initialSeq: afterTicks.seq + 1 },
  );
  assert.equal(round2.tick, 0);
  assert.equal(
    shouldApplyP2PStateUpdate(afterTicks.tick, afterTicks.seq, round2.tick, round2.seq),
    true,
  );

  // Also test host kick notification over DataChannel
  const hub = new MockPeerHub();
  const peerFactory = hub.createFactory();
  const host = new P2PHostSession({
    roomName: 'Kick Test',
    username: 'Host',
    skinId: 'acid-arcade',
    maxPlayers: 4,
    initialRoomCode: 'KICK99',
    peerFactory,
    callbacks: {},
  });
  host.start();
  await flushMicrotasks();

  let kickedReason = '';
  let assignedId = '';
  const guest = new P2PGuestSession({
    roomCode: 'KICK99',
    username: 'Rowdy',
    skinId: 'acid-arcade',
    peerFactory,
    callbacks: {
      onJoinSuccess: (pid) => {
        assignedId = pid;
      },
      onKicked: (reason) => {
        kickedReason = reason;
      },
    },
  });
  guest.connect();
  await flushMicrotasks();
  assert.ok(assignedId.length > 0);

  host.kickPlayer(assignedId);
  await flushMicrotasks(90);
  assert.match(kickedReason, /removed from the room/i);
  assert.equal(host.getRoomSnapshot().players.length, 1);

  guest.leaveRoom();
  host.closeRoom();
  await flushMicrotasks(80);
});

test('p2pEngine supports Unlimited match length (roundSeconds = 0) without timer auto-ending until host ends match', () => {
  const room = createHostRoomState({
    roomCode: 'INF123',
    roomName: 'Endless Arena',
    maxPlayers: 4,
    roundSeconds: 0,
    hostId: 'h1',
    hostName: 'Host',
    hostSkinId: 'acid-arcade',
  });
  assert.equal(room.roundSeconds, 0);

  let game = createInitialP2PGameState(room.players, { roundSeconds: room.roundSeconds });
  assert.equal(game.isUnlimited, true);
  assert.equal(game.remainingMs, 0);
  assert.equal(game.elapsedMs, 0);

  for (let i = 0; i < 15; i++) {
    game = advanceP2PGameState(game, P2P_SIM_TICK_MS, () => 0.5).state;
  }
  assert.equal(game.status, 'playing');
  assert.ok(game.elapsedMs >= P2P_SIM_TICK_MS * 15);

  const snapWhilePlaying = toP2PGameSnapshot(game, []);
  assert.equal(snapWhilePlaying.isUnlimited, true);
  assert.equal(snapWhilePlaying.elapsedMs, Math.round(game.elapsedMs));

  const ended = endP2PGameState(game);
  assert.equal(ended.status, 'ended');
  assert.equal(ended.winnerId, 'h1');
});

test('p2pNetwork detects ICE connection failure immediately before DataChannel opens and handles Host peer close', async () => {
  const hub = new MockPeerHub();
  const baseFactory = hub.createFactory();

  const host = new P2PHostSession({
    roomName: 'ICE Guard',
    username: 'Host',
    skinId: 'acid-arcade',
    maxPlayers: 4,
    initialRoomCode: 'ICE123',
    peerFactory: baseFactory,
    callbacks: {},
  });
  host.start();
  await flushMicrotasks();
  assert.equal(host.isRoomAvailable(), true);

  let iceErr = '';
  const failingGuest = new P2PGuestSession({
    roomCode: 'ICE123',
    username: 'Guest',
    skinId: 'acid-arcade',
    peerFactory: (id, opts) => {
      const peer = baseFactory(id, opts);
      return {
        get id() {
          return peer.id;
        },
        get destroyed() {
          return peer.destroyed;
        },
        get disconnected() {
          return peer.disconnected;
        },
        on: (ev, fn) => peer.on(ev, fn),
        reconnect: () => peer.reconnect(),
        destroy: () => peer.destroy(),
        connect: (targetId) => {
          const fakeListeners = new Map<string, Listener[]>();
          const fakeConn: PeerLikeDataConnection = {
            peer: targetId,
            open: false,
            peerConnection: null,
            send: () => {},
            close: () => {},
            on: (ev, fn) => {
              const arr = fakeListeners.get(ev) ?? [];
              arr.push(fn);
              fakeListeners.set(ev, arr);
              return fakeConn;
            },
          };
          queueMicrotask(() => {
            for (const fn of fakeListeners.get('iceStateChanged') ?? []) {
              fn('failed');
            }
          });
          return fakeConn;
        },
      };
    },
    callbacks: {
      onJoinError: (_reason, msg) => {
        iceErr = msg;
      },
    },
  });
  failingGuest.connect();
  await flushMicrotasks();
  assert.match(iceErr, /ICE connection failed/i);
  failingGuest.leaveRoom();

  host.closeRoom();
  await flushMicrotasks(80);
  assert.equal(host.isRoomAvailable(), false);
});

test('p2pProtocol fixed sim constants, adaptive broadcast cadence, and compact wire codec reduce payload size cleanly', () => {
  assert.equal(P2P_ARENA_COLS, 40);
  assert.equal(P2P_ARENA_ROWS, 24);
  assert.equal(P2P_FIXED_SIM_HZ, 25);
  assert.equal(P2P_FIXED_SIM_TICK_MS, 40);

  const twoPlayerRate = computeAdaptiveBroadcastIntervalMs(2, 0);
  const tenPlayerRate = computeAdaptiveBroadcastIntervalMs(10, 0);
  const congestedRate = computeAdaptiveBroadcastIntervalMs(
    4,
    P2P_DATA_CHANNEL_HIGH_WATER_BYTES + 1024,
  );
  assert.ok(
    twoPlayerRate >= P2P_STATE_BROADCAST_MIN_MS &&
      twoPlayerRate <= P2P_STATE_BROADCAST_MAX_MS,
  );
  assert.ok(tenPlayerRate > twoPlayerRate);
  assert.equal(congestedRate, P2P_STATE_BROADCAST_MAX_MS);

  const players = Array.from({ length: 10 }, (_, idx) => ({
    id: `p-${idx}`,
    name: `Snake${idx}`,
    skinId: 'acid-arcade',
    isHost: idx === 0,
    connected: true,
    joinedAt: idx + 1,
    pingMs: idx * 5,
  }));
  let game = createInitialP2PGameState(players, { roundSeconds: 90 });
  const snap0 = toP2PGameSnapshot(game, [], 1000);
  const kfWire = encodeP2PCompactSnapshot(snap0, null, true, 1000);
  assert.equal(kfWire.kf, 1);
  assert.equal(kfWire.c, 40);
  assert.equal(kfWire.r, 24);

  const decoded0 = decodeP2PCompactSnapshot(kfWire, null);
  assert.equal(decoded0.needsKeyframe, false);
  assert.equal(decoded0.snapshot?.snakes.length, 10);

  // Advance one 40ms simulation tick (same grid cell tick -> delta omits stationary foods & metadata)
  game = advanceP2PGameState(game, P2P_FIXED_SIM_TICK_MS, () => 0.5).state;
  const snap1 = toP2PGameSnapshot(game, game.lastEvents, 1040);
  const deltaWire = encodeP2PCompactSnapshot(snap1, snap0, false, 1040);
  assert.equal(deltaWire.kf, 0);
  assert.equal(deltaWire.fd, undefined);
  assert.ok(JSON.stringify(deltaWire).length < JSON.stringify(snap1).length * 0.65);

  // Decoding a delta without prior baseline triggers keyframe recovery request
  const missingBaseline = decodeP2PCompactSnapshot(deltaWire, null);
  assert.equal(missingBaseline.needsKeyframe, true);
  assert.equal(missingBaseline.snapshot, null);

  // Decoding against baseline preserves all 10 snakes and accurate metadata
  const decoded1 = decodeP2PCompactSnapshot(deltaWire, decoded0.snapshot);
  assert.equal(decoded1.needsKeyframe, false);
  assert.equal(decoded1.snapshot?.snakes.length, 10);
  assert.equal(decoded1.snapshot?.snakes[9].name, 'Snake9');
});

test('P2PInterpolator smoothly interpolates across same-tick and cross-tick snapshots without rewinding or hiding remote snakes on delayed packets', () => {
  const players = [
    {
      id: 'host',
      name: 'Host',
      skinId: 'acid-arcade',
      isHost: true,
      connected: true,
      joinedAt: 1,
      pingMs: 0,
    },
    {
      id: 'guest',
      name: 'Guest',
      skinId: 'neon-volt',
      isHost: false,
      connected: true,
      joinedAt: 2,
      pingMs: 18,
    },
  ];
  let game = createInitialP2PGameState(players, { roundSeconds: 60 });
  const interp = new P2PInterpolator();

  // Feed snapshots simulated at ~15 Hz (every 66ms)
  const localStartMs = 10_000;
  const timeline: number[] = [];
  let prevProgress = -1;
  for (let i = 0; i < 8; i++) {
    const dt = i === 0 ? 0 : 66;
    if (dt > 0) {
      game = advanceP2PGameState(game, dt, () => 0.5).state;
    }
    const snap = toP2PGameSnapshot(game, game.lastEvents, localStartMs + i * 66);
    interp.pushSnapshot(snap, localStartMs + i * 66);
    timeline.push(snap.elapsedMs);
  }

  // Sample at 60 FPS across the buffered window -> all 2 snakes remain visible and render state updates monotonically
  let lastSeenElapsed = -1;
  for (let f = 0; f < 25; f++) {
    const now = localStartMs + 160 + f * 16.6;
    const sample = interp.sample(now, 'guest');
    assert.ok(sample);
    assert.equal(sample.renderState.snakes.length, 2);
    assert.equal(sample.renderState.snakes[0].id, 'guest');
    assert.equal(sample.renderState.snakes[1].id, 'host');
    assert.ok(sample.tickProgress >= 0 && sample.tickProgress <= 1);
    assert.ok(sample.snapshot.elapsedMs >= lastSeenElapsed);
    lastSeenElapsed = sample.snapshot.elapsedMs;
    prevProgress = sample.tickProgress;
  }
  assert.ok(prevProgress >= 0);

  // Delayed packet simulation: advance wall clock +250ms with no new snapshots -> remote snake MUST stay visible
  const delayedSample = interp.sample(localStartMs + 900, 'guest');
  assert.ok(delayedSample);
  assert.equal(delayedSample.renderState.snakes.length, 2);
  assert.equal(delayedSample.renderState.snakes[1].alive, true);
});

test('P2PHostSession broadcasts compact updates, skips only congested DataChannels without blocking healthy peers, and recovers missing keyframes', async () => {
  const hub = new MockPeerHub();
  const peerFactory = hub.createFactory();

  const host = new P2PHostSession({
    roomName: 'Perf Arena',
    username: 'Host',
    skinId: 'acid-arcade',
    maxPlayers: 4,
    initialRoomCode: 'PERF99',
    peerFactory,
    callbacks: {},
  });
  host.start();
  await flushMicrotasks();

  const g1Snaps: number[] = [];
  const g2Snaps: number[] = [];

  const guest1 = new P2PGuestSession({
    roomCode: 'PERF99',
    username: 'HealthyGuest',
    skinId: 'acid-arcade',
    peerFactory,
    callbacks: {
      onGameState: (snap) => g1Snaps.push(snap.seq),
    },
  });
  const guest2 = new P2PGuestSession({
    roomCode: 'PERF99',
    username: 'SlowGuest',
    skinId: 'acid-arcade',
    peerFactory,
    callbacks: {
      onGameState: (snap) => g2Snaps.push(snap.seq),
    },
  });

  guest1.connect();
  guest2.connect();
  await flushMicrotasks();

  try {
    let game = createInitialP2PGameState(host.getRoomSnapshot().players, { roundSeconds: 60 });
    host.setPhaseAndBroadcastGame(toP2PGameSnapshot(game, []));
    await flushMicrotasks();
    assert.equal(g1Snaps.length, 1);
    assert.equal(g2Snaps.length, 1);

    // Simulate DataChannel backpressure strictly on guest2's host-side connection
    const hostConns = (host as unknown as { connectionsByClientId: Map<string, MockDataConnection> })
      .connectionsByClientId;
    const g2Conn = hostConns.get(guest2.clientId)!;
    g2Conn.dataChannel = { bufferedAmount: P2P_DATA_CHANNEL_HIGH_WATER_BYTES + 4096 };

    game = advanceP2PGameState(game, P2P_FIXED_SIM_TICK_MS, () => 0.5).state;
    host.broadcastGameSnapshot(toP2PGameSnapshot(game, []));
    await flushMicrotasks();

    // Healthy guest1 receives delta immediately, congested guest2 is skipped for intermediate delta
    assert.equal(g1Snaps.length, 2);
    assert.equal(g2Snaps.length, 1);

    // Backpressure drains on guest2 -> next broadcast automatically sends a full keyframe to guest2 so it resyncs cleanly
    g2Conn.dataChannel.bufferedAmount = 0;
    game = advanceP2PGameState(game, P2P_FIXED_SIM_TICK_MS, () => 0.5).state;
    host.broadcastGameSnapshot(toP2PGameSnapshot(game, []));
    await flushMicrotasks();
    assert.equal(g1Snaps.length, 3);
    assert.equal(g2Snaps.length, 2);

    // Disconnecting guest2 does not interrupt guest1 receiving updates
    guest2.leaveRoom();
    await flushMicrotasks(80);
    game = advanceP2PGameState(game, P2P_SIM_TICK_MS, () => 0.5).state;
    host.broadcastGameSnapshot(toP2PGameSnapshot(game, []));
    await flushMicrotasks();
    assert.equal(g1Snaps.length, 4);
  } finally {
    guest1.leaveRoom(true);
    guest2.leaveRoom(true);
    host.closeRoom('Test cleanup', true);
    await flushMicrotasks(20);
  }
});

test('P2PHostSession survives transient signaling disconnect, auto-reconnects while keeping room available, and destroys cleanly on immediate closeRoom', async () => {
  const hub = new MockPeerHub();
  const createdPeers: MockPeer[] = [];
  const peerFactory: PeerConstructor = (id) => {
    const p = new MockPeer(id, hub);
    createdPeers.push(p);
    return p;
  };

  const statuses: string[] = [];
  const errors: string[] = [];
  let readyCalls = 0;

  const host = new P2PHostSession({
    roomName: 'Signal Guard',
    username: 'Host',
    skinId: 'acid-arcade',
    maxPlayers: 4,
    initialRoomCode: 'SIG789',
    peerFactory,
    callbacks: {
      onStatusChange: (status) => statuses.push(status),
      onRoomReady: () => {
        readyCalls += 1;
      },
      onError: (err) => errors.push(err),
    },
  });

  try {
    host.start();
    // Duplicate start() must be a no-op
    host.start();
    await flushMicrotasks();

    assert.equal(createdPeers.length, 1);
    assert.equal(readyCalls, 1);
    assert.equal(host.isRoomAvailable(), true);
    assert.equal(host.getRegisteredPeerId(), 'SIG789');

    // Simulate PeerJS dropping signaling socket: emits 'network' then 'disconnected'
    const hostPeer = createdPeers[0];
    hostPeer.disconnected = true;
    hub.peers.delete('SIG789');
    hostPeer.emit('error', { type: 'network', message: 'Lost connection to server.' });
    hostPeer.emit('disconnected');

    assert.equal(host.isRoomAvailable(), false);
    assert.equal(errors.length, 0);
    assert.ok(statuses.includes('reconnecting'));

    // Wait for automatic reconnect timer (150ms) + microtask open
    await flushMicrotasks(240);

    assert.equal(host.isRoomAvailable(), true);
    assert.equal(readyCalls, 1); // room stays open without recreating lobby
    assert.equal(errors.length, 0);

    // Immediate closeRoom removes host synchronously from signaling hub
    host.closeRoom('Closed synchronously.', true);
    assert.equal(host.isRoomAvailable(), false);
    assert.equal(hub.peers.has('SIG789'), false);
    assert.equal(hostPeer.destroyed, true);
  } finally {
    host.closeRoom('Cleanup', true);
  }
});

test('P2PGuestSession handles lowercase/spaced codes, distinct error categories, and stale-slot reconnection on host', async () => {
  const hub = new MockPeerHub();
  const peerFactory = hub.createFactory();

  // 1. Invalid room code rejection without opening PeerJS
  let invalidReason = '';
  let invalidMsg = '';
  const invalidGuest = new P2PGuestSession({
    roomCode: '  ab12  ',
    username: 'BadCode',
    skinId: 'acid-arcade',
    peerFactory,
    callbacks: {
      onJoinError: (reason, msg) => {
        invalidReason = reason;
        invalidMsg = msg;
      },
    },
  });
  invalidGuest.connect();
  assert.equal(invalidReason, 'invalid_request');
  assert.match(invalidMsg, /Invalid room code/i);
  invalidGuest.leaveRoom(true);

  const host = new P2PHostSession({
    roomName: 'Reconnect Arena',
    username: 'Host',
    skinId: 'acid-arcade',
    maxPlayers: 2,
    initialRoomCode: 'RECON7',
    peerFactory,
    callbacks: {},
  });
  host.start();
  await flushMicrotasks();

  let joinSuccessCount = 0;
  let lastLobbyPlayers = 0;
  const guest = new P2PGuestSession({
    roomCode: '  recon7  ', // mixed lowercase + surrounding spaces
    username: 'Reconnector',
    skinId: 'acid-arcade',
    peerFactory,
    callbacks: {
      onJoinSuccess: (_id, lobby) => {
        joinSuccessCount += 1;
        lastLobbyPlayers = lobby.players.length;
      },
      onLobbyChange: (lobby) => {
        lastLobbyPlayers = lobby.players.length;
      },
    },
  });

  try {
    assert.equal(guest.roomCode, 'RECON7');
    guest.connect();
    // Duplicate connect() while in flight must be ignored cleanly
    guest.connect();
    await flushMicrotasks();

    assert.equal(joinSuccessCount, 1);
    assert.equal(lastLobbyPlayers, 2);

    // Simulate an asymmetric DataChannel drop where Guest sees close first while Host still holds stale slot
    const hostConns = (host as unknown as { connectionsByClientId: Map<string, MockDataConnection> })
      .connectionsByClientId;
    const staleHostConn = hostConns.get(guest.clientId)!;
    staleHostConn.open = false; // Host hasn't processed close yet, but channel isn't open
    const guestConn = (guest as unknown as { conn: MockDataConnection }).conn;
    guestConn.partner = null;
    guestConn.open = false;
    guestConn.emit('close');

    // Wait for guest's 650ms reconnect attempt + handshake
    await flushMicrotasks(750);

    assert.equal(joinSuccessCount, 2);
    assert.equal(host.getRoomSnapshot().players.length, 2);
  } finally {
    guest.leaveRoom(true);
    host.closeRoom('Cleanup', true);
    await flushMicrotasks(20);
  }
});
