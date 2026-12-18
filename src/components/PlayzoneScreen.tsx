import {
  Bot,
  Box,
  Clock,
  Globe2,
  Swords,
} from 'lucide-react';

export type PlayzoneOptionId =
  | 'multiplayer'
  | 'botsetup'
  | 'openworld'
  | 'limited'
  | '3d'
  | 'back';

export interface PlayzoneCardDef {
  id: Exclude<PlayzoneOptionId, 'back'>;
  title: string;
  subtitle: string;
  tag: string;
  accentClass: string;
}

export const PLAYZONE_CARDS: PlayzoneCardDef[] = [
  {
    id: 'multiplayer',
    title: 'Multiplayer',
    subtitle: 'WebRTC Peer-to-Peer Rooms · Up to 10 Players',
    tag: 'WebRTC P2P',
    accentClass: 'text-blue-300 border-blue-400/30',
  },
  {
    id: 'botsetup',
    title: 'Play with Bots',
    subtitle: 'Classic Toroidal Arena vs AI Snakes',
    tag: 'Classic AI',
    accentClass: 'text-emerald-300 border-emerald-400/30',
  },
  {
    id: 'openworld',
    title: 'Open World',
    subtitle: 'Massive 160x160 Map · Up to 100 Bots',
    tag: '+300 Coin Win',
    accentClass: 'text-rose-300 border-rose-400/30',
  },
  {
    id: 'limited',
    title: 'Limited Time',
    subtitle: 'Hit the Food Goal Before Time Runs Out',
    tag: 'Timed Blitz',
    accentClass: 'text-cyan-300 border-cyan-400/30',
  },
  {
    id: '3d',
    title: '3D Snake',
    subtitle: 'Configure 3D Arena, Skin, Bots & Speed',
    tag: '3D Arena',
    accentClass: 'text-orange-300 border-orange-400/30',
  },
];

interface PlayzoneScreenProps {
  focusIndex: number;
  isFullscreen: boolean;
  onFocusIndexChange: (index: number) => void;
  onActivateOption: (id: PlayzoneOptionId) => void;
  onHoverSound: () => void;
}

function renderCardIcon(id: PlayzoneCardDef['id']) {
  switch (id) {
    case 'multiplayer':
      return <Swords className="h-5 w-5 text-blue-300 shrink-0" aria-hidden="true" />;
    case 'botsetup':
      return <Bot className="h-5 w-5 text-emerald-300 shrink-0" aria-hidden="true" />;
    case 'openworld':
      return <Globe2 className="h-5 w-5 text-rose-300 shrink-0" aria-hidden="true" />;
    case 'limited':
      return <Clock className="h-5 w-5 text-cyan-300 shrink-0" aria-hidden="true" />;
    case '3d':
      return <Box className="h-5 w-5 text-orange-300 shrink-0" aria-hidden="true" />;
  }
}

export function PlayzoneScreen({
  focusIndex,
  isFullscreen,
  onFocusIndexChange,
  onActivateOption,
  onHoverSound,
}: PlayzoneScreenProps) {
  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-4 py-5 pointer-events-none">
      <div
        className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-white/12 bg-black/88 px-6 py-6 sm:px-7 sm:py-7 max-h-[92dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="playzone-heading"
      >
        <div className="flex flex-col items-center text-center">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-blue-400">
            SERPERA ARENA HUB
          </span>
          <h2
            id="playzone-heading"
            className="mt-1 text-2xl sm:text-3xl font-bold uppercase tracking-[0.18em] text-white pl-[0.18em]"
          >
            Playzone
          </h2>
          <p className="mt-1.5 text-xs text-neutral-400">
            Select a gameplay mode — all skins, coins, and player stats carry over
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {PLAYZONE_CARDS.map((card, idx) => {
            const selected = focusIndex === idx;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`playzone-btn-${card.id}`}
                aria-current={selected ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen && focusIndex !== idx) {
                    onHoverSound();
                    onFocusIndexChange(idx);
                  }
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onActivateOption(card.id);
                }}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer ${
                  selected
                    ? 'border-blue-400 bg-blue-500/18 translate-y-[-1px]'
                    : 'border-white/12 bg-white/[0.04] hover:bg-white/[0.08] hover:border-white/25'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {renderCardIcon(card.id)}
                    <span className="text-sm font-bold uppercase tracking-[0.1em] text-white">
                      {card.title}
                    </span>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${card.accentClass}`}
                  >
                    {card.tag}
                  </span>
                </div>
                <span className="text-xs text-neutral-300 leading-snug">
                  {card.subtitle}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2.5">
          <button
            type="button"
            data-testid="playzone-btn-back"
            aria-current={focusIndex === PLAYZONE_CARDS.length ? 'true' : undefined}
            onMouseEnter={() => {
              if (!isFullscreen && focusIndex !== PLAYZONE_CARDS.length) {
                onHoverSound();
                onFocusIndexChange(PLAYZONE_CARDS.length);
              }
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              onActivateOption('back');
            }}
            className={`flex h-11 w-full max-w-xs items-center justify-center rounded-lg border text-sm font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
              focusIndex === PLAYZONE_CARDS.length
                ? 'border-white/40 bg-white/16 text-white'
                : 'border-white/15 bg-white/[0.05] text-neutral-200 hover:bg-white/12'
            }`}
          >
            Back
          </button>
          <p className="text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
            WASD / Arrows Navigate · Enter Select · Esc Back
          </p>
        </div>
      </div>
    </main>
  );
}
