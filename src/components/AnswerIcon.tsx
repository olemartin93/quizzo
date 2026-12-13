import { cn } from '../lib/cn.ts';

export type AnswerShape = 'star' | 'hexagon' | 'heart' | 'bolt';

export interface AnswerStyle {
  shape: AnswerShape;
  label: string;
  /** Background + 3D shadow classes for answer tiles. */
  tile: string;
  /** Solid colour class for bars/dots. */
  solid: string;
  text: string;
}

// Quizzo's own answer identities: four colours, four shapes.
export const ANSWER_STYLES: readonly AnswerStyle[] = [
  { shape: 'star', label: 'Star', tile: 'bg-ans-sun shadow-[0_6px_0_var(--color-ans-sun-dark)]', solid: 'bg-ans-sun', text: 'text-ans-sun' },
  { shape: 'hexagon', label: 'Hexagon', tile: 'bg-ans-sea shadow-[0_6px_0_var(--color-ans-sea-dark)]', solid: 'bg-ans-sea', text: 'text-ans-sea' },
  { shape: 'heart', label: 'Heart', tile: 'bg-ans-berry shadow-[0_6px_0_var(--color-ans-berry-dark)]', solid: 'bg-ans-berry', text: 'text-ans-berry' },
  { shape: 'bolt', label: 'Bolt', tile: 'bg-ans-grape shadow-[0_6px_0_var(--color-ans-grape-dark)]', solid: 'bg-ans-grape', text: 'text-ans-grape' },
];

export function answerStyle(index: number): AnswerStyle {
  const style = ANSWER_STYLES[index % ANSWER_STYLES.length];
  if (!style) throw new Error('No answer style');
  return style;
}

const PATHS: Record<AnswerShape, string> = {
  star: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
  hexagon: 'M12 2l8.66 5v10L12 22l-8.66-5V7z',
  heart: 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.2 1.7-2 3.2-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z',
  bolt: 'M13.5 2L4 13.5h6.5L9 22l11-12.5h-6.8z',
};

export function AnswerIcon({ index, className }: { index: number; className?: string }) {
  const style = answerStyle(index);
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-8 shrink-0 fill-white drop-shadow', className)}>
      <path d={PATHS[style.shape]} />
    </svg>
  );
}
