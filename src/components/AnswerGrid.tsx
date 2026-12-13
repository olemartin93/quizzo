import { AnswerIcon, answerStyle } from './AnswerIcon.tsx';
import { cn } from '../lib/cn.ts';

interface AnswerGridProps {
  answers: string[];
  /** Makes tiles clickable (player). */
  onPick?: (index: number) => void;
  picked?: number | null;
  /** When set, highlights the correct answer and dims the rest. */
  correctIndex?: number | null;
  /** Answer counts shown on each tile after the reveal. */
  stats?: number[] | null;
  showText?: boolean;
  size?: 'md' | 'lg';
}

export function AnswerGrid({ answers, onPick, picked = null, correctIndex = null, stats = null, showText = true, size = 'md' }: AnswerGridProps) {
  const revealed = correctIndex !== null;
  return (
    <div className={cn('grid w-full gap-3 sm:gap-4', answers.length > 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}>
      {answers.map((text, i) => {
        const style = answerStyle(i);
        const isCorrect = revealed && i === correctIndex;
        const content = (
          <>
            <AnswerIcon index={i} className={size === 'lg' ? 'size-10' : 'size-8'} />
            {showText && <span className="flex-1 text-left break-words">{text}</span>}
            {stats && (
              <span className="rounded-xl bg-black/25 px-3 py-1 text-lg tabular-nums" aria-label={`${stats[i] ?? 0} answers`}>
                {stats[i] ?? 0}
              </span>
            )}
            {isCorrect && <span aria-label="Correct answer" className="text-2xl">✓</span>}
          </>
        );
        const classes = cn(
          'relative flex w-full items-center gap-4 rounded-2xl px-5 font-display font-extrabold text-white transition',
          size === 'lg' ? 'min-h-24 py-5 text-2xl' : 'min-h-20 py-4 text-xl',
          style.tile,
          revealed && !isCorrect && 'opacity-35 saturate-50',
          isCorrect && 'ring-4 ring-white',
          picked === i && !revealed && 'ring-4 ring-white',
        );
        return onPick ? (
          <button
            key={i}
            type="button"
            className={cn(classes, 'animate-pop-in hover:brightness-110 active:translate-y-1 active:shadow-none disabled:cursor-default')}
            style={{ animationDelay: `${i * 60}ms` }}
            onClick={() => onPick(i)}
            disabled={picked !== null}
            aria-label={`${style.label}: ${text}`}
            aria-keyshortcuts={String(i + 1)}
          >
            {content}
          </button>
        ) : (
          <div key={i} className={cn(classes, 'animate-pop-in')} style={{ animationDelay: `${i * 60}ms` }} data-correct={isCorrect || undefined}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
