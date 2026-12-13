import { AnimatedNumber } from './AnimatedNumber.tsx';
import { cn } from '../lib/cn.ts';
import type { Standing } from '../game/types.ts';

const MEDALS = ['🥇', '🥈', '🥉'];
const HEIGHTS = ['h-44 sm:h-56', 'h-32 sm:h-40', 'h-24 sm:h-28'];
const COLORS = [
  'from-amber-300 to-amber-500',
  'from-slate-200 to-slate-400',
  'from-orange-300 to-orange-600',
];
// Reveal 3rd, then 2nd, then the winner.
const DELAYS = [1.6, 0.8, 0];

export function Podium({ podium }: { podium: Standing[] }) {
  // Visual order: 2nd, 1st, 3rd.
  const order = [podium[1], podium[0], podium[2]].filter((entry): entry is Standing => Boolean(entry));
  return (
    <div className="flex w-full items-end justify-center gap-3 sm:gap-5" aria-label="Podium">
      {order.map((entry) => {
        const place = Math.min(Math.max(podium.indexOf(entry), 0), 2);
        const delay = DELAYS[place] ?? 0;
        return (
          <div key={entry.id} className="flex w-28 flex-col items-center sm:w-40">
            <div className="animate-pop-in text-center" style={{ animationDelay: `${delay + 0.6}s` }}>
              <div className={cn('text-5xl sm:text-6xl', place === 0 && 'animate-float')}>{entry.avatar}</div>
              <div className="mt-1 max-w-full truncate font-display text-lg font-black sm:text-xl">{entry.nickname}</div>
              <div className="font-bold text-white/70">
                <AnimatedNumber value={entry.score} from={0} durationMs={1400} /> pts
              </div>
            </div>
            <div
              className={cn('mt-2 flex w-full origin-bottom animate-rise items-start justify-center rounded-t-2xl bg-gradient-to-b pt-3 text-5xl shadow-2xl', HEIGHTS[place], COLORS[place])}
              style={{ animationDelay: `${delay}s` }}
            >
              <span aria-label={`Place ${entry.rank}`}>{MEDALS[place]}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
