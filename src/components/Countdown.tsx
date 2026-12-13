import { useEffect, useRef } from 'react';
import { audio } from '../audio/audioEngine.ts';

/** Big "3 · 2 · 1 · Go!" before each question. */
export function Countdown({ remainingMs, label }: { remainingMs: number; label: string }) {
  const n = Math.ceil(remainingMs / 1000);
  const lastPlayed = useRef<number | null>(null);

  useEffect(() => {
    if (lastPlayed.current === n) return;
    lastPlayed.current = n;
    audio.play(n > 0 ? 'countdown' : 'go');
  }, [n]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <p className="animate-slide-up font-display text-2xl font-extrabold text-white/80 sm:text-3xl">{label}</p>
      <div key={n} className="animate-zoom-count font-display text-[9rem] leading-none font-black text-gradient drop-shadow-2xl sm:text-[12rem]">
        {n > 0 ? n : 'Go!'}
      </div>
    </div>
  );
}
