import React from 'react';

export type WorldCollectibleEntityKind = 'chest' | 'mystery-box';
export type WorldCollectibleTier = 'normal' | 'epic' | 'premium';

export interface CollectibleVisualMeta {
  title: string;
  tierLabel: string;
  primary: string;
  secondary: string;
  trim: string;
  glow: string;
  badgeClass: string;
}

export const COLLECTIBLE_META: Record<
  WorldCollectibleEntityKind,
  Record<WorldCollectibleTier, CollectibleVisualMeta>
> = {
  chest: {
    normal: {
      title: 'Normal Chest',
      tierLabel: 'Normal',
      primary: '#7C2D12',
      secondary: '#D97706',
      trim: '#FCD34D',
      glow: 'rgba(245, 158, 11, 0.38)',
      badgeClass: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
    },
    epic: {
      title: 'Epic Chest',
      tierLabel: 'Epic',
      primary: '#4C1D95',
      secondary: '#7C3AED',
      trim: '#FDE047',
      glow: 'rgba(139, 92, 246, 0.42)',
      badgeClass: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
    },
    premium: {
      title: 'Premium Chest',
      tierLabel: 'Premium',
      primary: '#9A3412',
      secondary: '#EA580C',
      trim: '#FEF08A',
      glow: 'rgba(250, 204, 21, 0.48)',
      badgeClass: 'border-yellow-300/45 bg-yellow-400/15 text-yellow-200',
    },
  },
  'mystery-box': {
    normal: {
      title: 'Normal Mystery Box',
      tierLabel: 'Normal',
      primary: '#0F172A',
      secondary: '#0284C7',
      trim: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.36)',
      badgeClass: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
    },
    epic: {
      title: 'Epic Mystery Box',
      tierLabel: 'Epic',
      primary: '#2E1065',
      secondary: '#7E22CE',
      trim: '#E879F9',
      glow: 'rgba(217, 70, 239, 0.4)',
      badgeClass: 'border-purple-400/40 bg-purple-500/15 text-purple-200',
    },
    premium: {
      title: 'Premium Mystery Box',
      tierLabel: 'Premium',
      primary: '#0B132B',
      secondary: '#1D4ED8',
      trim: '#FACC15',
      glow: 'rgba(250, 204, 21, 0.44)',
      badgeClass: 'border-amber-300/45 bg-amber-400/15 text-amber-200',
    },
  },
};

export function getCollectibleMeta(
  kind: WorldCollectibleEntityKind,
  tier: WorldCollectibleTier,
): CollectibleVisualMeta {
  return COLLECTIBLE_META[kind][tier];
}

interface WorldCollectibleLogoProps {
  kind: WorldCollectibleEntityKind;
  tier: WorldCollectibleTier;
  size?: number;
  className?: string;
}

/**
 * Distinct SVG emblems for Chests (warm ornate treasure chest on circular medallion)
 * vs Mystery Boxes (sharp holographic isometric '?' cube on octagonal prism frame).
 */
export const WorldCollectibleLogo: React.FC<WorldCollectibleLogoProps> = ({
  kind,
  tier,
  size = 44,
  className = '',
}) => {
  const meta = getCollectibleMeta(kind, tier);
  const gradId = `wc-${kind}-${tier}`;

  if (kind === 'chest') {
    const claspColor =
      tier === 'premium' ? '#FEF08A' : tier === 'epic' ? '#FDE047' : '#FBBF24';
    const gemColor =
      tier === 'premium' ? '#38BDF8' : tier === 'epic' ? '#F472B6' : '#34D399';
    const coinColor = '#FACC15';

    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-hidden="true"
        data-logo-id={`${kind}-${tier}`}
      >
        <defs>
          <linearGradient id={`${gradId}-lid`} x1="12" y1="16" x2="52" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={meta.secondary} />
            <stop offset="100%" stopColor={meta.primary} />
          </linearGradient>
          <linearGradient id={`${gradId}-gold`} x1="16" y1="26" x2="48" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Warm circular medallion backing */}
        <circle
          cx="32"
          cy="32"
          r="28.5"
          fill="#140E08"
          stroke={meta.trim}
          strokeOpacity="0.6"
          strokeWidth="2"
        />
        <circle
          cx="32"
          cy="32"
          r="24.5"
          stroke={meta.trim}
          strokeOpacity="0.18"
          strokeDasharray="3 3"
          strokeWidth="1.2"
        />

        {/* Tier crown / wing crest above lid */}
        {tier === 'epic' && (
          <path
            d="M21 15.5L26.5 11L32 15.5L37.5 11L43 15.5"
            stroke="#C4B5FD"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {tier === 'premium' && (
          <path
            d="M19 16.5L24 10L32 14.5L40 10L45 16.5H19Z"
            fill="#FACC15"
            stroke="#FEF08A"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        )}

        {/* Slightly cracked-open arched chest lid showing golden glow seam */}
        <path
          d="M12 27C12 20 19.5 16.5 32 16.5C44.5 16.5 52 20 52 27V30H12V27Z"
          fill={`url(#${gradId}-lid)`}
          stroke={claspColor}
          strokeWidth="2.2"
        />
        {/* Lid wood plank curve & brass ribs */}
        <path d="M21.5 17.8V30M42.5 17.8V30" stroke={claspColor} strokeWidth="2.6" />
        {/* Treasure gleam slit */}
        <rect x="13" y="29.5" width="38" height="3.2" rx="1.2" fill={`url(#${gradId}-gold)`} />

        {/* Tapered lower chest vault */}
        <path
          d="M13.5 32.5H50.5L48 49C47.7 50.6 46.3 51.8 44.6 51.8H19.4C17.7 51.8 16.3 50.6 16 49L13.5 32.5Z"
          fill={meta.primary}
          stroke={claspColor}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Corner & vertical gold straps */}
        <path d="M21.5 32.5L22.5 51.5" stroke={claspColor} strokeWidth="3.4" />
        <path d="M42.5 32.5L41.5 51.5" stroke={claspColor} strokeWidth="3.4" />
        {/* Peek coins */}
        <circle cx="17.5" cy="30.2" r="2.1" fill={coinColor} />
        <circle cx="46.5" cy="30.2" r="2.1" fill={coinColor} />

        {/* Ornate central padlock plate & gem */}
        <path
          d="M26.8 27.5H37.2V37.2C37.2 39.2 35 41.2 32 42.2C29 41.2 26.8 39.2 26.8 37.2V27.5Z"
          fill="#0F172A"
          stroke={claspColor}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <polygon points="32,30.5 34.7,34 32,37.8 29.3,34" fill={gemColor} />
      </svg>
    );
  }

  // Mystery Box variants: Futuristic isometric '?' cube inside an octagonal holo emblem
  const accentGlyph =
    tier === 'premium' ? '#FEF08A' : tier === 'epic' ? '#F5D0FE' : '#E0F2FE';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
      data-logo-id={`${kind}-${tier}`}
    >
      <defs>
        <linearGradient id={`${gradId}-front`} x1="14" y1="22" x2="34" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.secondary} />
          <stop offset="100%" stopColor={meta.primary} />
        </linearGradient>
      </defs>

      {/* Octagonal prism badge plate */}
      <polygon
        points="20,4 44,4 60,20 60,44 44,60 20,60 4,44 4,20"
        fill="#070D1B"
        stroke={meta.trim}
        strokeOpacity="0.65"
        strokeWidth="2"
      />

      {/* Isometric Mystery Cube */}
      <polygon
        points="32,12 50,21.5 32,31 14,21.5"
        fill={meta.secondary}
        stroke={meta.trim}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <polygon
        points="14,21.5 32,31 32,52 14,42.5"
        fill={`url(#${gradId}-front)`}
        stroke={meta.trim}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <polygon
        points="50,21.5 32,31 32,52 50,42.5"
        fill={meta.primary}
        stroke={meta.trim}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Glowing top star / energy core */}
      <polygon
        points="32,16.5 34.4,20.2 38.6,21.5 34.4,22.8 32,26.5 29.6,22.8 25.4,21.5 29.6,20.2"
        fill={accentGlyph}
      />

      {/* Large unmistakable '?' glyph on front-left & front-right cube faces */}
      <path
        d="M19.8 33.4C19.8 31.3 21.7 30 23.8 30.8C25.5 31.4 26.2 33 25.4 34.5C24.7 35.8 23.1 36.4 23.1 38.3V39.5"
        stroke={accentGlyph}
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <circle cx="23.1" cy="43.5" r="1.65" fill={accentGlyph} />

      <path
        d="M38.2 34.5C38.2 32.4 40.1 31.1 42.2 31.9C43.9 32.5 44.6 34.1 43.8 35.6C43.1 36.9 41.5 37.5 41.5 39.4V40.5"
        stroke={meta.trim}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="41.5" cy="44.3" r="1.6" fill={meta.trim} />
    </svg>
  );
};
