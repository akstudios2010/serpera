import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import {
  PLAYER_NAME_MAX_LENGTH,
  validatePlayerName,
} from '../game/economy';

interface PlayerProfileScreenProps {
  playerName: string;
  focusRow: number; // 0 = input, 1 = Save, 2 = Back
  isFullscreen: boolean;
  onFocusRowChange: (row: number) => void;
  onSaveName: (name: string) => void;
  onBack: () => void;
}

export function PlayerProfileScreen({
  playerName,
  focusRow,
  isFullscreen,
  onFocusRowChange,
  onSaveName,
  onBack,
}: PlayerProfileScreenProps) {
  const [draftName, setDraftName] = useState(playerName);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const handleSaveRef = useRef<() => void>(() => {});

  useEffect(() => {
    setDraftName(playerName);
  }, [playerName]);

  useEffect(() => {
    if (focusRow === 0) {
      inputRef.current?.focus();
    } else if (document.activeElement === inputRef.current) {
      inputRef.current?.blur();
    }
  }, [focusRow]);

  const handleSave = () => {
    const check = validatePlayerName(draftName);
    if (!check.valid) {
      setErrorMsg(check.error);
      setSavedNotice(false);
      return;
    }
    setErrorMsg(null);
    setDraftName(check.trimmed);
    onSaveName(check.trimmed);
    setSavedNotice(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      savedTimerRef.current = null;
      setSavedNotice(false);
    }, 1800);
  };

  handleSaveRef.current = handleSave;

  useEffect(() => {
    const onExternalSave = () => {
      handleSaveRef.current();
    };
    window.addEventListener('snake-trigger-profile-save', onExternalSave);
    return () => {
      window.removeEventListener('snake-trigger-profile-save', onExternalSave);
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
    };
  }, []);

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-6 pointer-events-none">
      <div
        data-testid="player-profile-screen"
        className="pointer-events-auto w-full max-w-sm rounded-2xl border border-white/14 bg-black/88 px-7 py-7 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-heading"
      >
        <h2
          id="profile-heading"
          className="text-center text-2xl font-bold tracking-[0.18em] uppercase text-white pl-[0.18em]"
        >
          Player Profile
        </h2>

        <div className="mt-5 flex flex-col gap-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400">
              Player Name
            </div>
            <div
              data-testid="profile-current-name"
              className="mt-1 text-lg font-bold text-white truncate"
            >
              {playerName || 'Not set'}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSave();
            }}
            className="flex flex-col gap-2"
          >
            <label
              htmlFor="profile-name-input"
              className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400"
            >
              Edit Name
            </label>
            <input
              ref={inputRef}
              id="profile-name-input"
              data-testid="profile-name-input"
              type="text"
              maxLength={PLAYER_NAME_MAX_LENGTH}
              value={draftName}
              onMouseEnter={() => {
                if (!isFullscreen) onFocusRowChange(0);
              }}
              onFocus={() => onFocusRowChange(0)}
              onChange={(e) => {
                setDraftName(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Enter player name"
              className={`h-11 w-full rounded-lg border bg-white/[0.05] px-3.5 text-sm font-medium text-white placeholder:text-neutral-600 focus:border-blue-400 focus:outline-none transition-colors ${
                focusRow === 0
                  ? 'border-blue-400 ring-1 ring-blue-400/70'
                  : 'border-white/14'
              }`}
            />

            {errorMsg && (
              <p
                data-testid="profile-error"
                className="text-xs font-medium text-rose-400"
                role="alert"
              >
                {errorMsg}
              </p>
            )}

            {savedNotice && !errorMsg && (
              <p
                data-testid="profile-saved-notice"
                className="flex items-center gap-1.5 text-xs font-medium text-blue-400"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved</span>
              </p>
            )}

            <div className="mt-2 flex flex-col gap-2.5">
              <button
                type="submit"
                data-testid="profile-save-button"
                onMouseEnter={() => {
                  if (!isFullscreen) onFocusRowChange(1);
                }}
                className={`flex h-11 w-full items-center justify-center rounded-lg border text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer ${
                  focusRow === 1
                    ? 'border-blue-300 bg-blue-500 ring-2 ring-blue-400/75'
                    : 'border-blue-400 bg-blue-600 hover:bg-blue-500'
                }`}
              >
                Save
              </button>

              <button
                type="button"
                data-testid="profile-back-button"
                onMouseEnter={() => {
                  if (!isFullscreen) onFocusRowChange(2);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBack();
                }}
                className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-sm font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                  focusRow === 2
                    ? 'border-blue-400 bg-white/16 text-white ring-2 ring-blue-400/75'
                    : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14 hover:text-white'
                }`}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </button>
            </div>
          </form>
        </div>

        <p className="mt-4 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
          ↑/↓ Navigate · Enter Save / Select · Esc Back
        </p>
      </div>
    </main>
  );
}

interface NamePromptModalProps {
  onConfirmName: (name: string) => void;
  onCancel: () => void;
}

export function NamePromptModal({
  onConfirmName,
  onCancel,
}: NamePromptModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePlayerName(nameInput);
    if (!check.valid) {
      setErrorMsg(check.error);
      return;
    }
    onConfirmName(check.trimmed);
  };

  return (
    <div
      data-testid="name-prompt-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="name-prompt-heading"
    >
      <div className="w-full max-w-sm rounded-2xl border border-white/16 bg-[#080B12]/95 px-7 py-7 shadow-2xl">
        <h2
          id="name-prompt-heading"
          className="text-center text-xl font-bold tracking-[0.15em] uppercase text-white"
        >
          Enter Player Name
        </h2>
        <p className="mt-2 text-center text-xs text-neutral-400">
          Used on your match HUD and standings across all game modes
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3">
          <input
            ref={inputRef}
            data-testid="name-prompt-input"
            type="text"
            maxLength={PLAYER_NAME_MAX_LENGTH}
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Your player name"
            className="h-11 w-full rounded-lg border border-blue-400/70 bg-white/[0.06] px-3.5 text-sm font-medium text-white placeholder:text-neutral-500 focus:border-blue-400 focus:outline-none"
          />

          {errorMsg && (
            <p
              data-testid="name-prompt-error"
              className="text-xs font-medium text-rose-400"
              role="alert"
            >
              {errorMsg}
            </p>
          )}

          <div className="mt-1 flex gap-2.5">
            <button
              type="button"
              data-testid="name-prompt-cancel"
              onClick={onCancel}
              className="flex h-10 flex-1 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-xs font-semibold uppercase tracking-[0.12em] text-neutral-200 hover:bg-white/14 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="name-prompt-confirm"
              className="flex h-10 flex-1 items-center justify-center rounded-lg border border-blue-400 bg-blue-600 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-blue-500 cursor-pointer"
            >
              Continue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
