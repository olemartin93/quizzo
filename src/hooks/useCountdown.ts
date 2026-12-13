import { useEffect, useState } from 'react';

/** Milliseconds left until `deadline` on the given clock, refreshed ~10×/s. */
export function useRemaining(deadline: number | null, clock: () => number = Date.now, intervalMs = 100): number {
  const compute = () => (deadline === null ? 0 : Math.max(0, deadline - clock()));
  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    setRemaining(compute());
    if (deadline === null) return;
    const id = setInterval(() => {
      const left = compute();
      setRemaining(left);
      if (left <= 0) clearInterval(id);
    }, intervalMs);
    return () => clearInterval(id);
  }, [deadline, clock, intervalMs]);

  return remaining;
}

export const performanceClock = () => performance.now();
