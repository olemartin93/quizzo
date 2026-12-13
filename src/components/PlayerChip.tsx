import { cn } from '../lib/cn.ts';
import type { PublicPlayer } from '../game/types.ts';

interface PlayerChipProps {
  player: Pick<PublicPlayer, 'nickname' | 'avatar'> & { connected?: boolean };
  highlight?: boolean;
  onRemove?: () => void;
  delayMs?: number;
}

export function PlayerChip({ player, highlight, onRemove, delayMs = 0 }: PlayerChipProps) {
  const body = (
    <>
      <span className="text-2xl">{player.avatar}</span>
      <span className="max-w-40 truncate">{player.nickname}</span>
      {player.connected === false && <span title="Disconnected">📡</span>}
    </>
  );
  const classes = cn(
    'inline-flex animate-pop-in items-center gap-2 rounded-full border px-4 py-2 font-display text-lg font-extrabold',
    highlight ? 'border-brand-400 bg-brand-500/30' : 'border-white/15 bg-white/10',
    player.connected === false && 'opacity-50',
  );
  if (onRemove) {
    return (
      <button
        type="button"
        onClick={onRemove}
        title={`Remove ${player.nickname}`}
        aria-label={`Remove ${player.nickname}`}
        className={cn(classes, 'transition hover:border-rose-400 hover:bg-rose-500/20 hover:line-through')}
        style={{ animationDelay: `${delayMs}ms` }}
      >
        {body}
      </button>
    );
  }
  return (
    <span className={classes} style={{ animationDelay: `${delayMs}ms` }}>
      {body}
    </span>
  );
}
