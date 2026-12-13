import { AnimatedNumber } from './AnimatedNumber.tsx';
import { cn } from '../lib/cn.ts';
import type { Standing } from '../game/types.ts';

function Movement({ entry }: { entry: Standing }) {
  if (entry.previousRank === null || entry.previousRank === entry.rank) return <span className="w-8" />;
  const up = entry.rank < entry.previousRank;
  const diff = Math.abs(entry.previousRank - entry.rank);
  return (
    <span
      className={cn('w-8 text-center text-sm font-black', up ? 'text-emerald-300' : 'text-rose-300')}
      aria-label={up ? `Up ${diff}` : `Down ${diff}`}
    >
      {up ? '▲' : '▼'}
      {diff}
    </span>
  );
}

export function Leaderboard({ entries, highlightId }: { entries: Standing[]; highlightId?: string | null }) {
  return (
    <ol className="flex w-full flex-col gap-2.5" aria-label="Leaderboard">
      {entries.map((entry, i) => (
        <li
          key={entry.id}
          className={cn(
            'flex animate-slide-up items-center gap-3 rounded-2xl px-4 py-3 font-display text-lg font-extrabold sm:text-xl',
            entry.id === highlightId ? 'bg-brand-500 shadow-lg shadow-brand-500/30' : 'glass',
          )}
          style={{ animationDelay: `${i * 90}ms` }}
        >
          <span className="w-9 text-white/70">#{entry.rank}</span>
          <Movement entry={entry} />
          <span className="text-2xl">{entry.avatar}</span>
          <span className="min-w-0 flex-1 truncate">{entry.nickname}</span>
          {entry.streak >= 2 && (
            <span className="rounded-full bg-orange-500/25 px-2 py-0.5 text-base" title={`${entry.streak} in a row`}>
              🔥{entry.streak}
            </span>
          )}
          <span className="tabular-nums">
            <AnimatedNumber value={entry.score} />
          </span>
        </li>
      ))}
    </ol>
  );
}
