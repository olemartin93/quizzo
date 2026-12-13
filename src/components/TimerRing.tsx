import { cn } from '../lib/cn.ts';

/** Circular countdown showing whole seconds left. */
export function TimerRing({ remainingMs, totalMs, className }: { remainingMs: number; totalMs: number; className?: string }) {
  const fraction = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;
  const seconds = Math.ceil(remainingMs / 1000);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const urgent = remainingMs <= 5000;
  return (
    <div className={cn('relative size-24 shrink-0', urgent && remainingMs > 0 && 'animate-wiggle [animation-iteration-count:infinite]', className)} role="timer" aria-label={`${seconds} seconds left`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={radius} className="fill-night-800/80 stroke-white/10" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className={cn('transition-[stroke-dashoffset] duration-100 ease-linear', urgent ? 'stroke-accent-500' : 'stroke-mint-400')}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-3xl font-black tabular-nums">{seconds}</span>
    </div>
  );
}
