import { Link } from 'react-router';
import { cn } from '../lib/cn.ts';

export function Logo({ size = 'md', linked = true }: { size?: 'sm' | 'md' | 'xl'; linked?: boolean }) {
  const text = (
    <span
      className={cn(
        'font-display font-black tracking-tight drop-shadow-[0_4px_0_rgba(0,0,0,0.35)]',
        size === 'sm' && 'text-2xl',
        size === 'md' && 'text-4xl',
        size === 'xl' && 'text-7xl sm:text-8xl',
      )}
    >
      <span className="text-gradient">Quizzo</span>
      <span className="inline-block animate-wiggle text-brand-400 [animation-iteration-count:infinite] [animation-duration:2.4s]">!</span>
    </span>
  );
  return linked ? (
    <Link to="/" aria-label="Quizzo home" className="inline-block">
      {text}
    </Link>
  ) : (
    text
  );
}
