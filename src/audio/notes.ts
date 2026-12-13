// Note names → frequencies, and the compact pattern notation used by tracks.

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" → 440, "C#5" → 554.37, "Bb2" → 116.54. Returns null for invalid names. */
export function noteToFrequency(name: string): number | null {
  const match = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!match) return null;
  const [, letter = 'C', accidental, octave = '4'] = match;
  const semitone = (SEMITONES[letter] ?? 0) + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
  const midi = (Number(octave) + 1) * 12 + semitone;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** One step of a parsed pattern: frequencies to start, and how many steps they last. */
export interface PatternEvent {
  frequencies: number[];
  steps: number;
}

export const STEPS_PER_BAR = 16;

/**
 * Parses a pattern: bars separated by `|`, 16 whitespace-separated steps per bar.
 *   `.`        rest
 *   `-`        hold the previous note one more step
 *   `x`        a drum hit
 *   `C4`       a note;  `C4+E4+G4` a chord
 * Returns one entry per step (null where nothing starts).
 */
export function parsePattern(pattern: string): (PatternEvent | null)[] {
  const bars = pattern.split('|').map((bar) => bar.trim().split(/\s+/));
  bars.forEach((bar, i) => {
    if (bar.length !== STEPS_PER_BAR) throw new Error(`Bar ${i + 1} has ${bar.length} steps, expected ${STEPS_PER_BAR}`);
  });

  const tokens = bars.flat();
  const events: (PatternEvent | null)[] = tokens.map(() => null);
  let last: PatternEvent | null = null;

  tokens.forEach((token, i) => {
    if (token === '.') {
      last = null;
    } else if (token === '-') {
      if (last) last.steps += 1;
    } else if (token === 'x') {
      last = { frequencies: [], steps: 1 };
      events[i] = last;
    } else {
      const frequencies = token.split('+').map((name) => {
        const freq = noteToFrequency(name);
        if (freq === null) throw new Error(`Unknown note "${name}"`);
        return freq;
      });
      last = { frequencies, steps: 1 };
      events[i] = last;
    }
  });
  return events;
}

/** Duration of one 16th-note step in seconds. */
export function stepSeconds(bpm: number): number {
  return 60 / bpm / 4;
}
