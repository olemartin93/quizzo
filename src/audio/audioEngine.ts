import { parsePattern, stepSeconds, type PatternEvent } from './notes.ts';
import { playInstrument, tone, type ToneOptions } from './synth.ts';
import { TRACKS, type Track, type TrackId, type Voice } from './tracks.ts';
import { getAudioSettings, subscribeAudioSettings } from './settings.ts';

const LOOKAHEAD_S = 0.15;
const TICK_MS = 25;
const FADE_S = 0.6;
const MUSIC_LEVEL = 0.55;

interface ParsedVoice {
  voice: Voice;
  events: (PatternEvent | null)[];
}

/** Plays one looping track with a look-ahead scheduler (sample-accurate timing). */
class Sequencer {
  private readonly voices: ParsedVoice[];
  private readonly out: GainNode;
  private step = 0;
  private nextTime: number;
  private readonly interval: ReturnType<typeof setInterval>;
  urgent = false;

  constructor(
    private readonly ctx: AudioContext,
    dest: AudioNode,
    private readonly track: Track,
  ) {
    this.voices = track.voices.map((voice) => ({ voice, events: parsePattern(voice.pattern) }));
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + FADE_S);
    this.out.connect(dest);
    this.nextTime = ctx.currentTime + 0.05;
    this.interval = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  private tick(): void {
    const bpm = this.track.bpm * (this.urgent ? this.track.urgentTempo : 1);
    const stepLength = stepSeconds(bpm);
    // If the tab was throttled, skip ahead instead of playing a burst of notes.
    if (this.nextTime < this.ctx.currentTime - 0.2) this.nextTime = this.ctx.currentTime + 0.02;
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD_S) {
      for (const { voice, events } of this.voices) {
        if (voice.urgentOnly && !this.urgent) continue;
        const event = events[this.step % events.length];
        if (event) playInstrument(this.ctx, this.out, voice.instrument, event.frequencies, this.nextTime, event.steps * stepLength * 0.95, voice.gain);
      }
      this.step += 1;
      this.nextTime += stepLength;
    }
  }

  stop(): void {
    clearInterval(this.interval);
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(Math.max(this.out.gain.value, 0.0001), now);
    this.out.gain.exponentialRampToValueAtTime(0.0001, now + FADE_S);
    setTimeout(() => this.out.disconnect(), (FADE_S + LOOKAHEAD_S) * 1000 + 100);
  }
}

type Effect = 'join' | 'countdown' | 'go' | 'lockIn' | 'correct' | 'wrong' | 'reveal' | 'fanfare' | 'tick' | 'whoosh';

const EFFECTS: Record<Effect, ToneOptions[]> = {
  join: [
    { freq: 660, duration: 0.08, type: 'sine', volume: 0.15 },
    { freq: 990, start: 0.08, duration: 0.12, type: 'sine', volume: 0.15 },
  ],
  countdown: [{ freq: 440, duration: 0.12, type: 'triangle', volume: 0.2 }],
  go: [
    { freq: 660, duration: 0.12, type: 'triangle', volume: 0.2 },
    { freq: 990, start: 0.1, duration: 0.3, type: 'triangle', volume: 0.22 },
  ],
  lockIn: [
    { freq: 520, duration: 0.07, type: 'square', volume: 0.1 },
    { freq: 780, start: 0.07, duration: 0.1, type: 'square', volume: 0.1 },
  ],
  correct: [
    { freq: 523, duration: 0.12, type: 'square', volume: 0.11 },
    { freq: 659, start: 0.11, duration: 0.12, type: 'square', volume: 0.11 },
    { freq: 784, start: 0.22, duration: 0.2, type: 'square', volume: 0.12 },
    { freq: 1047, start: 0.34, duration: 0.35, type: 'square', volume: 0.12 },
  ],
  wrong: [
    { freq: 247, duration: 0.25, type: 'sawtooth', volume: 0.1, glideTo: 147 },
    { freq: 185, start: 0.22, duration: 0.4, type: 'sawtooth', volume: 0.1, glideTo: 98 },
  ],
  reveal: [
    { freq: 392, duration: 0.1, type: 'triangle', volume: 0.14 },
    { freq: 523, start: 0.1, duration: 0.1, type: 'triangle', volume: 0.14 },
    { freq: 784, start: 0.2, duration: 0.25, type: 'triangle', volume: 0.14 },
  ],
  fanfare: [523, 523, 523, 659, 784, 659, 784, 1047].map((freq, i, all) => ({
    freq,
    start: i * 0.13,
    duration: i === all.length - 1 ? 0.7 : 0.12,
    type: 'square' as const,
    volume: 0.11,
  })),
  tick: [{ freq: 1050, duration: 0.05, type: 'square', volume: 0.07 }],
  whoosh: [{ freq: 300, duration: 0.35, type: 'sine', volume: 0.12, glideTo: 1200 }],
};

/**
 * Owns the AudioContext. Browsers only allow audio after a user gesture, so
 * the context is created lazily and requested music starts once unlocked.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sequencer: Sequencer | null = null;
  private playingTrack: TrackId | null = null;
  private wantedTrack: TrackId | null = null;
  private urgent = false;

  constructor() {
    if (typeof window === 'undefined') return;
    subscribeAudioSettings(() => this.applySettings());
    // Any first interaction unlocks audio.
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });
  }

  /** Call from a click/tap handler to make sure audio can play. */
  unlock(): void {
    const ctx = this.context();
    if (ctx?.state === 'suspended') void ctx.resume().then(() => this.syncMusic());
    else this.syncMusic();
  }

  /** Select the background track (null = silence). Safe to call repeatedly. */
  setMusic(track: TrackId | null): void {
    this.wantedTrack = track;
    this.syncMusic();
  }

  /** "Hurry up" mode for the last seconds of a question. */
  setUrgent(urgent: boolean): void {
    this.urgent = urgent;
    if (this.sequencer) this.sequencer.urgent = urgent;
  }

  play(effect: Effect): void {
    if (!getAudioSettings().effects) return;
    const ctx = this.context();
    if (!ctx || !this.master || ctx.state !== 'running') return;
    for (const options of EFFECTS[effect]) tone(ctx, this.master, options);
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.connect(this.master);
    this.applySettings();
    return this.ctx;
  }

  private applySettings(): void {
    const { volume } = getAudioSettings();
    if (this.ctx && this.master && this.musicBus) {
      this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.05);
      this.musicBus.gain.setTargetAtTime(MUSIC_LEVEL, this.ctx.currentTime, 0.05);
    }
    this.syncMusic();
  }

  private syncMusic(): void {
    const target = getAudioSettings().music ? this.wantedTrack : null;
    if (target === this.playingTrack) return;
    const ctx = this.ctx;
    if (target && (!ctx || ctx.state !== 'running' || !this.musicBus)) return; // wait for unlock

    this.sequencer?.stop();
    this.sequencer = null;
    this.playingTrack = null;
    if (target && ctx && this.musicBus) {
      this.sequencer = new Sequencer(ctx, this.musicBus, TRACKS[target]);
      this.sequencer.urgent = this.urgent;
      this.playingTrack = target;
    }
  }
}

export const audio = new AudioEngine();
export type { Effect, TrackId };
