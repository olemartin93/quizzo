import { noteToFrequency, parsePattern, stepSeconds, STEPS_PER_BAR } from './notes.ts';
import { TRACKS } from './tracks.ts';

describe('noteToFrequency', () => {
  it.each([
    ['A4', 440],
    ['A3', 220],
    ['C4', 261.63],
    ['C#5', 554.37],
    ['Bb2', 116.54],
  ])('%s → %f Hz', (note, hz) => {
    expect(noteToFrequency(note)).toBeCloseTo(hz, 1);
  });

  it('rejects invalid names', () => {
    expect(noteToFrequency('H2')).toBeNull();
    expect(noteToFrequency('C')).toBeNull();
  });
});

describe('parsePattern', () => {
  it('parses notes, chords, holds, rests and hits', () => {
    const events = parsePattern('A4 - - . C4+E4 . x . . . . . . . . -');
    expect(events).toHaveLength(16);
    expect(events[0]).toEqual({ frequencies: [440], steps: 3 });
    expect(events[1]).toBeNull();
    expect(events[4]?.frequencies).toHaveLength(2);
    expect(events[6]).toEqual({ frequencies: [], steps: 1 });
  });

  it('rejects bars with the wrong length and unknown notes', () => {
    expect(() => parsePattern('A4 . .')).toThrow(/expected 16/);
    expect(() => parsePattern('Q4 . . . . . . . . . . . . . . .')).toThrow(/Unknown note/);
  });

  it('computes step length', () => {
    expect(stepSeconds(120)).toBe(0.125);
  });
});

describe('soundtrack', () => {
  for (const [id, track] of Object.entries(TRACKS)) {
    it(`"${id}" has well-formed voices`, () => {
      expect(track.bpm).toBeGreaterThan(60);
      for (const voice of track.voices) {
        const events = parsePattern(voice.pattern);
        expect(events.length % STEPS_PER_BAR).toBe(0);
        expect(events.some(Boolean)).toBe(true);
      }
    });
  }
});
