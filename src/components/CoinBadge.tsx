interface SnakeCoinIconProps {
  className?: string;
}

export function SnakeCoinIcon({ className = 'h-4 w-4' }: SnakeCoinIconProps) {
  return (
    <img
      src="/assets/snake-coin.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`inline-block shrink-0 select-none object-contain ${className}`}
    />
  );
}

interface CoinBadgeProps {
  balance: number;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  testId?: string;
  className?: string;
}

export function CoinBadge({
  balance,
  label,
  size = 'md',
  testId,
  className = '',
}: CoinBadgeProps) {
  const paddingClass =
    size === 'sm'
      ? 'px-2.5 py-1 text-xs gap-1.5'
      : size === 'lg'
        ? 'px-3.5 py-1.5 text-base gap-2'
        : 'px-3 py-1 text-sm gap-1.5';

  const iconClass =
    size === 'sm'
      ? 'h-4 w-4'
      : size === 'lg'
        ? 'h-6 w-6'
        : 'h-5 w-5';

  return (
    <div
      data-testid={testId}
      className={`inline-flex items-center rounded-lg border border-amber-400/35 bg-amber-500/12 font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap shrink-0 ${paddingClass} ${className}`}
      aria-label={label ? `${label}: ${balance} coins` : `${balance} coins`}
    >
      <SnakeCoinIcon className={iconClass} />
      {label && (
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-200/80">
          {label}
        </span>
      )}
      <span className="text-white">{balance}</span>
    </div>
  );
}
