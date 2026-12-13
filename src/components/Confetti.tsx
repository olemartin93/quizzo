import { useEffect, useRef } from 'react';

const COLORS = ['#f97316', '#0d9488', '#db2777', '#7c3aed', '#facc15', '#ffffff'];

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
}

/** Lightweight canvas confetti burst; no dependencies. */
export function Confetti({ pieces = 160, durationMs = 6000 }: { pieces?: number; durationMs?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const resize = () => {
      canvas.width = window.innerWidth * devicePixelRatio;
      canvas.height = window.innerHeight * devicePixelRatio;
    };
    resize();
    window.addEventListener('resize', resize);

    const w = () => canvas.width;
    const h = () => canvas.height;
    const parts: Piece[] = Array.from({ length: pieces }, () => ({
      x: Math.random() * w(),
      y: -Math.random() * h() * 0.6,
      vx: (Math.random() - 0.5) * 4 * devicePixelRatio,
      vy: (2 + Math.random() * 4) * devicePixelRatio,
      size: (6 + Math.random() * 8) * devicePixelRatio,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? '#fff',
    }));

    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w(), h());
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, elapsed - durationMs + 1500) / 1500);
      for (const p of parts) {
        p.x += p.vx + Math.sin((now + p.y) / 400) * devicePixelRatio;
        p.y += p.vy;
        p.rotation += p.spin;
        if (p.y > h() && elapsed < durationMs - 2000) {
          p.y = -20;
          p.x = Math.random() * w();
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (elapsed < durationMs) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w(), h());
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [pieces, durationMs]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40 size-full" />;
}
