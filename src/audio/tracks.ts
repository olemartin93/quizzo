// Original background music for Quizzo, written for this project as simple
// step-sequencer patterns and synthesized live with the Web Audio API.
// Chord progressions are common-practice; melodies are our own.

export type Instrument = 'bass' | 'pad' | 'pluck' | 'lead' | 'kick' | 'snare' | 'hat';

export interface Voice {
  instrument: Instrument;
  /** See `parsePattern` for the notation. Voices loop independently. */
  pattern: string;
  gain: number;
  /** Only plays while the music is in "hurry up" mode (last seconds of a question). */
  urgentOnly?: boolean;
}

export interface Track {
  name: string;
  bpm: number;
  /** Tempo multiplier in "hurry up" mode. */
  urgentTempo: number;
  voices: Voice[];
}

export type TrackId = 'lobby' | 'question' | 'victory';

export const TRACKS: Record<TrackId, Track> = {
  // Laid-back, funky loop in F major while players trickle in.
  lobby: {
    name: 'Neon Lobby',
    bpm: 100,
    urgentTempo: 1,
    voices: [
      {
        instrument: 'pad',
        gain: 0.16,
        pattern: [
          'F3+A3+C4+E4 - - - - - - - - - - - - - - .',
          'A3+C4+E4+G4 - - - - - - - - - - - - - - .',
          'D3+F3+A3+C4 - - - - - - - - - - - - - - .',
          'G3+B3+D4+F4 - - - - - - - - - - - G3+C4+E4 - - .',
        ].join(' | '),
      },
      {
        instrument: 'bass',
        gain: 0.32,
        pattern: [
          'F2 - . F2 . . C3 . F2 . . . E2 . F2 .',
          'A2 - . A2 . . E2 . A2 . . . G2 . A2 .',
          'D2 - . D2 . . A2 . D2 . . . C3 . D3 .',
          'G2 - . G2 . . D3 . G2 . . . C3 . B2 .',
        ].join(' | '),
      },
      {
        instrument: 'pluck',
        gain: 0.2,
        pattern: [
          'A4 . C5 . . A4 G4 . F4 - . . . . . .',
          'E4 . G4 . . E4 C5 . A4 - . . . . . .',
          'D5 . C5 . A4 . F4 . . . G4 . A4 - . .',
          'B4 - . . G4 . D5 . . . C5 . B4 . G4 .',
          'A4 . C5 . . A4 G4 . F4 . A4 . C5 - . .',
          'E5 . D5 . C5 . G4 . A4 - . . . . . .',
          'F5 . E5 . D5 . C5 . A4 . . . G4 . F4 .',
          'G4 - . . A4 . B4 . C5 - - - . . . .',
        ].join(' | '),
      },
      { instrument: 'kick', gain: 0.5, pattern: 'x . . . . . . . x . x . . . . .' },
      { instrument: 'snare', gain: 0.22, pattern: '. . . . x . . . . . . . x . . .' },
      { instrument: 'hat', gain: 0.07, pattern: 'x . x . x . x . x . x . x . x x' },
    ],
  },

  // Driving A-minor groove for answering; speeds up with extra hats when time is short.
  question: {
    name: 'Brain Sprint',
    bpm: 128,
    urgentTempo: 1.12,
    voices: [
      {
        instrument: 'bass',
        gain: 0.3,
        pattern: [
          'A1 . A2 . A1 . A2 . A1 . A2 . A1 . A2 .',
          'F1 . F2 . F1 . F2 . F1 . F2 . F1 . F2 .',
          'C2 . C3 . C2 . C3 . C2 . C3 . C2 . C3 .',
          'G1 . G2 . G1 . G2 . G1 . G2 . B1 . B2 .',
        ].join(' | '),
      },
      {
        instrument: 'pluck',
        gain: 0.1,
        pattern: [
          'A3 C4 E4 A4 E4 C4 A3 C4 E4 A4 E4 C4 A3 C4 E4 C4',
          'F3 A3 C4 F4 C4 A3 F3 A3 C4 F4 C4 A3 F3 A3 C4 A3',
          'C4 E4 G4 C5 G4 E4 C4 E4 G4 C5 G4 E4 C4 E4 G4 E4',
          'G3 B3 D4 G4 D4 B3 G3 B3 D4 G4 D4 B3 G3 B3 D4 B3',
        ].join(' | '),
      },
      {
        instrument: 'lead',
        gain: 0.08,
        pattern: [
          'E5 - . E5 D5 . C5 - . . . . A4 . C5 .',
          'D5 - . C5 A4 - . . F4 . A4 . C5 - . .',
          'E5 . G5 . E5 . D5 . C5 - . . D5 . E5 .',
          'D5 - . . B4 - . . G4 . B4 . D5 - . .',
          'A5 - . G5 E5 - . . C5 . E5 . G5 - . .',
          'F5 - . E5 C5 - . . A4 . C5 . F5 - . .',
          'E5 . D5 . C5 . D5 . E5 - . . G5 - . .',
          'D5 - - . B4 . G4 . B4 . D5 . E5 - - .',
        ].join(' | '),
      },
      { instrument: 'kick', gain: 0.55, pattern: 'x . . . x . . . x . . . x . . x' },
      { instrument: 'snare', gain: 0.24, pattern: '. . . . x . . . . . . . x . . .' },
      { instrument: 'hat', gain: 0.08, pattern: '. . x . . . x . . . x . . . x .' },
      { instrument: 'hat', gain: 0.07, urgentOnly: true, pattern: 'x x . x x x . x x x . x x x x x' },
    ],
  },

  // Bright, celebratory loop in C major for the podium.
  victory: {
    name: 'Victory Lap',
    bpm: 116,
    urgentTempo: 1,
    voices: [
      {
        instrument: 'pad',
        gain: 0.15,
        pattern: [
          'C4+E4+G4 - - - - - - - - - - - - - - .',
          'G3+B3+D4 - - - - - - - - - - - - - - .',
          'A3+C4+E4 - - - - - - - - - - - - - - .',
          'F3+A3+C4 - - - - - - - G3+B3+D4 - - - - - - .',
        ].join(' | '),
      },
      {
        instrument: 'bass',
        gain: 0.3,
        pattern: [
          'C2 . . C2 . . C3 . C2 . . C2 . . G2 .',
          'G1 . . G1 . . G2 . G1 . . G1 . . D2 .',
          'A1 . . A1 . . A2 . A1 . . A1 . . E2 .',
          'F1 . . F1 . . F2 . G1 . . G1 . . B1 .',
        ].join(' | '),
      },
      {
        instrument: 'lead',
        gain: 0.09,
        pattern: [
          'G4 . C5 . E5 - . . D5 . C5 . D5 - . .',
          'B4 . D5 . G5 - . . F5 . E5 . D5 - . .',
          'C5 . E5 . A5 - . . G5 . E5 . C5 - . .',
          'A4 . C5 . F5 - . . D5 . B4 . G4 - . .',
        ].join(' | '),
      },
      { instrument: 'kick', gain: 0.5, pattern: 'x . . . x . . . x . . . x . . .' },
      { instrument: 'snare', gain: 0.24, pattern: '. . . . x . . . . . . . x . x .' },
      { instrument: 'hat', gain: 0.07, pattern: 'x . x x x . x x x . x x x . x x' },
    ],
  },
};
