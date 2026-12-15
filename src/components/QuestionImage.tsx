import { cn } from '../lib/cn.ts';
import type { QuizImage } from '../game/types.ts';

/** Credit line for openly licensed images, e.g. "Jane Doe · CC BY 4.0 · Openverse". */
export function creditText(image: QuizImage): string {
  const credit = image.credit;
  if (!credit) return '';
  return [credit.author, credit.license, credit.provider].filter(Boolean).join(' · ');
}

interface QuestionImageProps {
  image: QuizImage;
  className?: string;
  imgClassName?: string;
  /** Link the credit to the image's source page. */
  linkCredit?: boolean;
}

export function QuestionImage({ image, className, imgClassName, linkCredit = false }: QuestionImageProps) {
  const credit = creditText(image);
  const sourceUrl = image.credit?.sourceUrl ?? '';
  return (
    <figure className={cn('flex min-h-0 flex-col items-center gap-1', className)}>
      <img
        src={image.src}
        alt={image.alt}
        referrerPolicy="no-referrer"
        decoding="async"
        className={cn('min-h-0 rounded-2xl bg-white/5 object-contain shadow-xl', imgClassName)}
      />
      {credit && (
        <figcaption className="max-w-full truncate text-xs text-white/50">
          📷{' '}
          {linkCredit && sourceUrl ? (
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
              {credit}
            </a>
          ) : (
            credit
          )}
        </figcaption>
      )}
    </figure>
  );
}
