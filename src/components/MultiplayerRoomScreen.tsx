import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Lock,
  LogOut,
  Pencil,
  Play,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { P2PConnectionStatus } from '../game/p2pNetwork';
import {
  DEFAULT_P2P_ROUND_SECONDS,
  isValidRoomCode,
  MAX_P2P_PLAYERS,
  MIN_P2P_PLAYERS,
  normalizeRoomCode,
  UNLIMITED_P2P_ROUND_SECONDS,
  type P2PLobbySnapshot,
} from '../game/p2pProtocol';
import { getSkinById } from '../game/skins';

export type MultiplayerEntryTab = 'create' | 'join';

interface MultiplayerHubProps {
  selectedIndex: number;
  isFullscreen: boolean;
  noticeMessage: string | null;
  onSelectIndex: (idx: number) => void;
  onChooseCreate: () => void;
  onChooseJoin: () => void;
  onBack: () => void;
  onHoverSound: () => void;
  onDismissNotice: () => void;
}

export function MultiplayerHubScreen({
  selectedIndex,
  isFullscreen,
  noticeMessage,
  onSelectIndex,
  onChooseCreate,
  onChooseJoin,
  onBack,
  onHoverSound,
  onDismissNotice,
}: MultiplayerHubProps) {
  const buttons = [
    { id: 'create', label: 'Create Room', primary: true, action: onChooseCreate },
    { id: 'join', label: 'Join Room', primary: false, action: onChooseJoin },
    { id: 'back', label: 'Back', primary: false, action: onBack },
  ];

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-6 pointer-events-none">
      <div
        className="pointer-events-auto w-full max-w-sm rounded-2xl bg-black/88 px-7 py-8 border border-white/12"
        role="dialog"
        aria-modal="true"
        aria-labelledby="multiplayer-heading"
      >
        <img
          src="/assets/aistudio/image_ffaae28a.png"
          alt="SERPERA"
          draggable={false}
          className="mx-auto mb-3 h-14 w-14 aspect-square object-contain rounded-lg select-none"
        />
        <h2
          id="multiplayer-heading"
          className="text-center text-2xl font-bold tracking-[0.18em] uppercase text-white pl-[0.18em]"
        >
          Multiplayer
        </h2>
        <p className="mt-2 text-center text-xs text-neutral-400">
          Direct browser-to-browser WebRTC P2P rooms (up to 10 players)
        </p>

        {noticeMessage && (
          <div
            data-testid="multiplayer-notice-banner"
            role="status"
            className="mt-4 flex items-start justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-950/55 px-3 py-2.5 text-xs text-amber-200"
          >
            <span>{noticeMessage}</span>
            <button
              type="button"
              aria-label="Dismiss multiplayer notice"
              onClick={onDismissNotice}
              className="text-amber-300/80 hover:text-white cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <nav
          aria-label="Multiplayer Menu"
          className="mt-6 flex w-full flex-col gap-2.5"
        >
          {buttons.map((btn, idx) => {
            const selected = selectedIndex === idx;
            return (
              <button
                key={btn.id}
                type="button"
                data-testid={`multiplayer-btn-${btn.id}`}
                aria-current={selected ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen && selectedIndex !== idx) {
                    onHoverSound();
                    onSelectIndex(idx);
                  }
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  btn.action();
                }}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold uppercase tracking-[0.12em] transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  btn.primary
                    ? selected
                      ? 'bg-blue-500 text-white border border-blue-400'
                      : 'bg-blue-600/90 text-white border border-blue-500/60 hover:bg-blue-500'
                    : selected
                      ? 'bg-white/14 text-white border border-blue-400/70'
                      : 'bg-white/[0.04] text-neutral-300 border border-white/10 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                <span>{btn.label}</span>
              </button>
            );
          })}
        </nav>

        <p className="mt-5 text-center font-mono text-[11px] tracking-[0.08em] text-neutral-500">
          ↑/↓ Navigate · Enter Select · Esc Back
        </p>
      </div>
    </main>
  );
}

interface MultiplayerRoomScreenProps {
  initialTab: MultiplayerEntryTab;
  defaultPlayerName: string;
  role: 'none' | 'host' | 'guest';
  localPlayerId: string | null;
  lobby: P2PLobbySnapshot | null;
  connectionStatus: P2PConnectionStatus;
  statusMessage: string | null;
  errorMessage: string | null;
  pingMs: number | null;
  onCreateRoom: (params: {
    username: string;
    roomName: string;
    password: string;
    maxPlayers: number;
    roundSeconds: number;
  }) => void;
  onJoinRoom: (params: {
    username: string;
    roomCode: string;
    password: string;
  }) => void;
  onRetryJoin: () => void;
  onStartGame: () => void;
  onRenameRoom: (nextName: string) => void;
  onKickPlayer: (playerId: string) => void;
  onCloseRoom: () => void;
  onLeaveRoom: () => void;
  onBack: () => void;
  onClearError: () => void;
}

export function MultiplayerRoomScreen({
  initialTab,
  defaultPlayerName,
  role,
  localPlayerId,
  lobby,
  connectionStatus,
  statusMessage,
  errorMessage,
  pingMs,
  onCreateRoom,
  onJoinRoom,
  onRetryJoin,
  onStartGame,
  onRenameRoom,
  onKickPlayer,
  onCloseRoom,
  onLeaveRoom,
  onBack,
  onClearError,
}: MultiplayerRoomScreenProps) {
  const [tab, setTab] = useState<MultiplayerEntryTab>(initialTab);
  const [username, setUsername] = useState<string>(defaultPlayerName || 'Player');
  const [roomName, setRoomName] = useState<string>('');
  const [createPassword, setCreatePassword] = useState<string>('');
  const [maxPlayers, setMaxPlayers] = useState<number>(MAX_P2P_PLAYERS);
  const [roundSeconds, setRoundSeconds] = useState<number>(DEFAULT_P2P_ROUND_SECONDS);

  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [joinPassword, setJoinPassword] = useState<string>('');
  const [formValidationError, setFormValidationError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  // Active Room Lobby (Host or Joined Guest)
  if (lobby && (role === 'host' || role === 'guest')) {
    const isHost = role === 'host';
    const isConnected = connectionStatus === 'connected';
    const handleCopy = async () => {
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(lobby.room.roomCode);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        try {
          const el = document.createElement('textarea');
          el.value = lobby.room.roomCode;
          el.setAttribute('readonly', '');
          el.style.position = 'fixed';
          el.style.opacity = '0';
          document.body.appendChild(el);
          el.select();
          copied = document.execCommand('copy');
          document.body.removeChild(el);
        } catch {
          copied = false;
        }
      }
      setCopiedCode(copied);
      if (copied) {
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current);
        }
        copiedTimerRef.current = window.setTimeout(() => {
          copiedTimerRef.current = null;
          setCopiedCode(false);
        }, 1600);
      }
    };

    const submitRename = (e: React.FormEvent) => {
      e.preventDefault();
      if (renameDraft.trim().length > 0) {
        onRenameRoom(renameDraft.trim());
      }
      setEditingRoomName(false);
    };

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-4 py-5 pointer-events-none">
        <div
          data-testid="p2p-lobby-card"
          className="pointer-events-auto w-full max-w-lg rounded-2xl border border-white/12 bg-black/90 px-6 py-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="p2p-lobby-heading"
        >
          {/* Header: Room Name + Connection Status */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-blue-400">
                  {isHost ? 'Host Lobby · WebRTC P2P' : 'Connected Room · WebRTC P2P'}
                </span>
                {lobby.room.hasPassword && (
                  <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] uppercase text-neutral-300">
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    Locked
                  </span>
                )}
              </div>

              {editingRoomName && isHost ? (
                <form onSubmit={submitRename} className="mt-1.5 flex items-center gap-2">
                  <label htmlFor="rename-room-input" className="sr-only">
                    New Room Name
                  </label>
                  <input
                    id="rename-room-input"
                    data-testid="p2p-rename-room-input"
                    type="text"
                    maxLength={28}
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-blue-400 bg-white/[0.06] px-3 text-sm font-semibold text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="p2p-rename-save-btn"
                    className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold uppercase text-white hover:bg-blue-500 cursor-pointer"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRoomName(false)}
                    className="h-9 rounded-lg border border-white/15 px-2.5 text-xs text-neutral-300 hover:bg-white/10 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="mt-1 flex items-center gap-2">
                  <h2
                    id="p2p-lobby-heading"
                    data-testid="p2p-lobby-room-name"
                    className="truncate text-xl sm:text-2xl font-bold uppercase tracking-[0.1em] text-white"
                  >
                    {lobby.room.roomName}
                  </h2>
                  {isHost && (
                    <button
                      type="button"
                      data-testid="p2p-rename-room-btn"
                      aria-label="Rename Room"
                      onClick={() => {
                        setRenameDraft(lobby.room.roomName);
                        setEditingRoomName(true);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-white/[0.05] text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer shrink-0"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div
              data-testid="p2p-connection-status"
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                isConnected
                  ? 'border-emerald-400/45 bg-emerald-950/70 text-emerald-200'
                  : connectionStatus === 'error' || connectionStatus === 'disconnected'
                    ? 'border-rose-400/45 bg-rose-950/70 text-rose-200'
                    : 'border-amber-400/45 bg-amber-950/70 text-amber-200'
              }`}
            >
              {isConnected ? (
                <Wifi className="h-3 w-3" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              )}
              <span>
                {isConnected
                  ? isHost
                    ? 'Connected (Host)'
                    : pingMs
                      ? `Connected · ${pingMs}ms`
                      : 'Connected'
                  : connectionStatus === 'reconnecting'
                    ? 'Reconnecting...'
                    : connectionStatus === 'connecting'
                      ? 'Connecting...'
                      : 'Offline'}
              </span>
            </div>
          </div>

          {/* Room Code & Host Info Strip */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                Room Code
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span
                  data-testid="room-code-display"
                  className="font-mono text-xl font-bold tracking-[0.22em] text-blue-400 tabular-nums"
                >
                  {lobby.room.roomCode}
                </span>
                <button
                  type="button"
                  data-testid="p2p-copy-code-btn"
                  aria-label="Copy Room Code"
                  onClick={() => void handleCopy()}
                  className="flex h-8 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 text-xs font-medium text-neutral-200 hover:bg-white/14 cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Host
                </span>
                <span
                  data-testid="room-host-player-name"
                  className="font-semibold text-white truncate max-w-[150px]"
                >
                  {lobby.hostName}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                  Players
                </span>
                <span
                  data-testid="p2p-player-count"
                  className="font-mono font-bold text-blue-300 tabular-nums"
                >
                  {lobby.players.length} / {lobby.room.maxPlayers}
                </span>
              </div>
            </div>
          </div>

          {/* Player Roster */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                Connected Players ({lobby.players.length}/{lobby.room.maxPlayers})
              </span>
              <span className="font-mono text-[10px] text-neutral-500">
                Round:{' '}
                {lobby.room.roundSeconds === UNLIMITED_P2P_ROUND_SECONDS
                  ? 'Unlimited'
                  : `${lobby.room.roundSeconds}s`}
              </span>
            </div>

            <div
              data-testid="p2p-player-list"
              className="max-h-[210px] overflow-y-auto divide-y divide-white/8 rounded-xl border border-white/10 bg-white/[0.02]"
            >
              {lobby.players.map((p) => {
                const skin = getSkinById(p.skinId);
                const isSelf = p.id === localPlayerId;
                return (
                  <div
                    key={p.id}
                    data-testid={`p2p-lobby-player-${p.id}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: skin.primaryColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-semibold text-white">
                        {p.name}
                      </span>
                      {isSelf && (
                        <span className="rounded bg-blue-500/20 border border-blue-400/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-blue-300 shrink-0">
                          You
                        </span>
                      )}
                      {p.isHost && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300 shrink-0">
                          <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                          Host
                        </span>
                      )}
                      <span className="hidden sm:inline truncate font-mono text-[10px] text-neutral-500">
                        {skin.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[10px] uppercase text-emerald-400">
                        Ready
                      </span>
                      {isHost && !p.isHost && (
                        <button
                          type="button"
                          data-testid={`p2p-kick-${p.id}`}
                          aria-label={`Kick ${p.name}`}
                          onClick={() => onKickPlayer(p.id)}
                          className="rounded-md border border-rose-400/35 bg-rose-950/60 px-2 py-1 font-mono text-[10px] font-semibold uppercase text-rose-200 hover:bg-rose-900/80 cursor-pointer"
                        >
                          Kick
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {statusMessage && (
            <p
              data-testid="room-status-note"
              className="mt-3 text-xs text-neutral-400"
            >
              {statusMessage}
            </p>
          )}

          {errorMessage && (
            <p
              data-testid="p2p-room-error"
              role="alert"
              className="mt-3 rounded-lg border border-rose-400/40 bg-rose-950/55 px-3 py-2 text-xs text-rose-200"
            >
              {errorMessage}
            </p>
          )}

          {/* Lobby Controls */}
          <div className="mt-5 flex flex-wrap gap-2.5">
            {isHost ? (
              <>
                <button
                  type="button"
                  data-testid="p2p-start-game-btn"
                  disabled={!isConnected}
                  onClick={onStartGame}
                  className="flex h-11 flex-1 min-w-[160px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-bold uppercase tracking-[0.12em] text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Start Game</span>
                </button>
                <button
                  type="button"
                  data-testid="p2p-close-room-btn"
                  onClick={onCloseRoom}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-950/50 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Close Room</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="p2p-leave-room-btn"
                onClick={onLeaveRoom}
                className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-200 hover:bg-white/12 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Leave Room</span>
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  // Create / Join Setup Screen
  const isBusy = connectionStatus === 'connecting' || connectionStatus === 'reconnecting';
  const displayedError = formValidationError ?? errorMessage;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormValidationError(null);
    onClearError();
    const cleanUser = username.trim();
    const cleanRoom = roomName.trim();
    if (!cleanUser) {
      setFormValidationError('Please enter your username.');
      return;
    }
    if (!cleanRoom) {
      setFormValidationError('Please enter a room name.');
      return;
    }
    onCreateRoom({
      username: cleanUser,
      roomName: cleanRoom,
      password: createPassword,
      maxPlayers,
      roundSeconds,
    });
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormValidationError(null);
    onClearError();
    const cleanUser = username.trim();
    const normalized = normalizeRoomCode(joinCodeInput);
    if (!cleanUser) {
      setFormValidationError('Please enter your username.');
      return;
    }
    if (!isValidRoomCode(normalized)) {
      setFormValidationError('Enter a valid 6-character alphanumeric room code.');
      return;
    }
    setJoinCodeInput(normalized);
    onJoinRoom({
      username: cleanUser,
      roomCode: normalized,
      password: joinPassword,
    });
  };

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-4 py-5 pointer-events-none">
      <div
        className="pointer-events-auto w-full max-w-md rounded-2xl bg-black/90 px-6 py-7 border border-white/12 max-h-[92dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-heading"
      >
        <h2
          id="room-heading"
          className="text-center text-2xl font-bold tracking-[0.16em] uppercase text-white"
        >
          {tab === 'create' ? 'Create Room' : 'Join Room'}
        </h2>
        <p className="mt-1.5 text-center text-xs text-neutral-400">
          Direct WebRTC P2P multiplayer · No server login needed
        </p>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          <button
            type="button"
            data-testid="p2p-tab-create"
            disabled={isBusy}
            onClick={() => {
              setFormValidationError(null);
              onClearError();
              setTab('create');
            }}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
              tab === 'create'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Room</span>
          </button>
          <button
            type="button"
            data-testid="p2p-tab-join"
            disabled={isBusy}
            onClick={() => {
              setFormValidationError(null);
              onClearError();
              setTab('join');
            }}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
              tab === 'join'
                ? 'bg-blue-600 text-white'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Join Room</span>
          </button>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreateSubmit} className="mt-5 flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="create-username-input"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
              >
                Username
              </label>
              <input
                id="create-username-input"
                data-testid="p2p-create-username"
                type="text"
                maxLength={18}
                disabled={isBusy}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your username"
                className="h-10 w-full rounded-lg border border-white/14 bg-white/[0.04] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="create-room-name-input"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
              >
                Room Name
              </label>
              <input
                id="create-room-name-input"
                data-testid="p2p-create-roomname"
                type="text"
                maxLength={28}
                disabled={isBusy}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Enter room name"
                className="h-10 w-full rounded-lg border border-white/14 bg-white/[0.04] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="create-max-players-select"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
                >
                  Max Players
                </label>
                <select
                  id="create-max-players-select"
                  data-testid="p2p-create-maxplayers"
                  disabled={isBusy}
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-white/14 bg-[#111520] px-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  {Array.from(
                    { length: MAX_P2P_PLAYERS - MIN_P2P_PLAYERS + 1 },
                    (_, i) => MIN_P2P_PLAYERS + i,
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n} Players
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="create-round-seconds-select"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
                >
                  Match Length
                </label>
                <select
                  id="create-round-seconds-select"
                  data-testid="p2p-create-duration"
                  disabled={isBusy}
                  value={roundSeconds}
                  onChange={(e) => setRoundSeconds(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-white/14 bg-[#111520] px-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value={60}>60 Seconds</option>
                  <option value={90}>90 Seconds</option>
                  <option value={120}>120 Seconds</option>
                  <option value={180}>180 Seconds</option>
                  <option value={UNLIMITED_P2P_ROUND_SECONDS}>Unlimited</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="create-password-input"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
              >
                Password (Optional)
              </label>
              <input
                id="create-password-input"
                data-testid="p2p-create-password"
                type="password"
                maxLength={24}
                disabled={isBusy}
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                placeholder="Leave blank for open room"
                className="h-10 w-full rounded-lg border border-white/14 bg-white/[0.04] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {statusMessage && isBusy && (
              <p
                data-testid="room-status-note"
                className="text-xs text-blue-300 font-mono"
              >
                {statusMessage}
              </p>
            )}

            {displayedError && (
              <div
                data-testid="p2p-form-error"
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
                <span>{displayedError}</span>
              </div>
            )}

            <div className="mt-2 flex gap-2.5">
              <button
                type="submit"
                data-testid="p2p-create-submit-btn"
                disabled={isBusy}
                className="flex h-11 flex-1 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-bold uppercase tracking-[0.12em] text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                {isBusy ? 'Creating...' : 'Create Room'}
              </button>
              <button
                type="button"
                data-testid="p2p-back-btn"
                onClick={onBack}
                className="flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-white/14 cursor-pointer"
              >
                Back
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoinSubmit} className="mt-5 flex flex-col gap-3.5">
            <div>
              <label
                htmlFor="join-username-input"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
              >
                Username
              </label>
              <input
                id="join-username-input"
                data-testid="p2p-join-username"
                type="text"
                maxLength={18}
                disabled={isBusy}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your username"
                className="h-10 w-full rounded-lg border border-white/14 bg-white/[0.04] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="join-room-input"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
              >
                Room Code (6 Characters)
              </label>
              <input
                id="join-room-input"
                data-testid="p2p-join-code"
                type="text"
                autoComplete="off"
                spellCheck={false}
                disabled={isBusy}
                value={joinCodeInput}
                onChange={(e) => {
                  setFormValidationError(null);
                  onClearError();
                  setJoinCodeInput(normalizeRoomCode(e.target.value));
                }}
                placeholder="ABC123"
                className="h-11 w-full rounded-lg border border-white/14 bg-white/[0.04] px-3.5 font-mono text-base font-bold uppercase tracking-[0.22em] text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="join-password-input"
                className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400 mb-1"
              >
                Room Password (If Protected)
              </label>
              <input
                id="join-password-input"
                data-testid="p2p-join-password"
                type="password"
                maxLength={24}
                disabled={isBusy}
                value={joinPassword}
                onChange={(e) => setJoinPassword(e.target.value)}
                placeholder="Optional password"
                className="h-10 w-full rounded-lg border border-white/14 bg-white/[0.04] px-3 text-sm text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {statusMessage && isBusy && (
              <p
                data-testid="room-status-note"
                className="text-xs text-blue-300 font-mono"
              >
                {statusMessage}
              </p>
            )}

            {displayedError && (
              <div
                data-testid="p2p-form-error"
                role="alert"
                className="flex flex-col gap-2 rounded-lg border border-rose-400/40 bg-rose-950/60 px-3 py-2.5 text-xs text-rose-200"
              >
                <div className="flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-300" aria-hidden="true" />
                  <span>{displayedError}</span>
                </div>
                {errorMessage && !isBusy && (
                  <button
                    type="button"
                    data-testid="p2p-retry-join-btn"
                    onClick={onRetryJoin}
                    className="self-start inline-flex items-center gap-1 rounded-md border border-rose-300/35 bg-rose-900/50 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-white hover:bg-rose-800/70 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            <div className="mt-2 flex gap-2.5">
              <button
                type="submit"
                data-testid="p2p-join-submit-btn"
                disabled={isBusy}
                className="flex h-11 flex-1 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-bold uppercase tracking-[0.12em] text-white hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
              >
                {isBusy ? 'Connecting...' : 'Join Room'}
              </button>
              <button
                type="button"
                data-testid="p2p-back-btn"
                onClick={onBack}
                className="flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-white/14 cursor-pointer"
              >
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
