import type { Instrument } from './tracks.ts';

// Small Web Audio instruments. Each function schedules one note at `time`.

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

function envelope(ctx: BaseAudioContext, dest: AudioNode, time: number, peak: number, attack: number, hold: number, release: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(peak, time + attack);
  gain.gain.setValueAtTime(peak, time + attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + hold + release);
  gain.connect(dest);
  return gain;
}

function osc(ctx: BaseAudioContext, type: OscillatorType, freq: number, dest: AudioNode, start: number, stop: number, detune = 0): void {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  o.detune.setValueAtTime(detune, start);
  o.connect(dest);
  o.start(start);
  o.stop(stop + 0.05);
}

function noiseHit(ctx: BaseAudioContext, dest: AudioNode, time: number, gain: number, filter: BiquadFilterType, cutoff: number, decay: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = cutoff;
  const env = envelope(ctx, dest, time, gain, 0.001, 0, decay);
  src.connect(f).connect(env);
  src.start(time);
  src.stop(time + decay + 0.05);
}

export function playInstrument(
  ctx: BaseAudioContext,
  dest: AudioNode,
  instrument: Instrument,
  frequencies: number[],
  time: number,
  duration: number,
  gain: number,
): void {
  switch (instrument) {
    case 'kick': {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, time);
      o.frequency.exponentialRampToValueAtTime(42, time + 0.12);
      o.connect(envelope(ctx, dest, time, gain, 0.002, 0.02, 0.25));
      o.start(time);
      o.stop(time + 0.35);
      return;
    }
    case 'snare':
      noiseHit(ctx, dest, time, gain, 'highpass', 1200, 0.16);
      osc(ctx, 'triangle', 185, envelope(ctx, dest, time, gain * 0.5, 0.001, 0, 0.08), time, time + 0.1);
      return;
    case 'hat':
      noiseHit(ctx, dest, time, gain, 'highpass', 7500, 0.045);
      return;
    case 'bass':
      for (const freq of frequencies) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, time);
        filter.frequency.exponentialRampToValueAtTime(300, time + duration);
        filter.Q.value = 6;
        filter.connect(envelope(ctx, dest, time, gain, 0.005, duration * 0.6, duration * 0.4 + 0.05));
        osc(ctx, 'sawtooth', freq, filter, time, time + duration + 0.1);
      }
      return;
    case 'pad': {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      filter.connect(envelope(ctx, dest, time, gain / Math.max(1, frequencies.length / 2), 0.25, Math.max(0, duration - 0.3), 0.6));
      for (const freq of frequencies) {
        osc(ctx, 'triangle', freq, filter, time, time + duration + 0.7, -6);
        osc(ctx, 'sawtooth', freq, filter, time, time + duration + 0.7, 7);
      }
      return;
    }
    case 'pluck':
      for (const freq of frequencies) {
        const env = envelope(ctx, dest, time, gain, 0.003, 0, Math.min(0.35, duration + 0.15));
        osc(ctx, 'triangle', freq, env, time, time + 0.4);
        osc(ctx, 'sine', freq * 2, envelope(ctx, dest, time, gain * 0.3, 0.002, 0, 0.12), time, time + 0.2);
      }
      return;
    case 'lead':
      for (const freq of frequencies) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2600;
        filter.connect(envelope(ctx, dest, time, gain, 0.01, duration * 0.7, duration * 0.3 + 0.08));
        osc(ctx, 'square', freq, filter, time, time + duration + 0.1);
        osc(ctx, 'sawtooth', freq, filter, time, time + duration + 0.1, 9);
      }
      return;
  }
}

export interface ToneOptions {
  freq: number;
  start?: number;
  duration?: number;
  type?: OscillatorType;
  volume?: number;
  glideTo?: number;
}

/** A one-shot synth blip for sound effects. */
export function tone(ctx: BaseAudioContext, dest: AudioNode, { freq, start = 0, duration = 0.15, type = 'square', volume = 0.12, glideTo }: ToneOptions): void {
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + duration);
  o.connect(envelope(ctx, dest, t0, volume, 0.01, 0, duration));
  o.start(t0);
  o.stop(t0 + duration + 0.05);
}
