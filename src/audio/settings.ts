// Persisted audio preferences with a tiny subscribe API for React.

export interface AudioSettings {
  music: boolean;
  effects: boolean;
  /** Master volume, 0–1. */
  volume: number;
}

const STORAGE_KEY = 'quizzo.audio';
export const DEFAULT_SETTINGS: AudioSettings = { music: true, effects: true, volume: 0.7 };

function load(): AudioSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return DEFAULT_SETTINGS;
    const r = raw as Record<string, unknown>;
    return {
      music: typeof r['music'] === 'boolean' ? r['music'] : DEFAULT_SETTINGS.music,
      effects: typeof r['effects'] === 'boolean' ? r['effects'] : DEFAULT_SETTINGS.effects,
      volume: typeof r['volume'] === 'number' ? Math.min(Math.max(r['volume'], 0), 1) : DEFAULT_SETTINGS.volume,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: AudioSettings | null = null;
const listeners = new Set<() => void>();

export function getAudioSettings(): AudioSettings {
  current ??= load();
  return current;
}

export function updateAudioSettings(patch: Partial<AudioSettings>): void {
  current = { ...getAudioSettings(), ...patch };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  for (const listener of listeners) listener();
}

export function subscribeAudioSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** For tests. */
export function resetAudioSettingsCache(): void {
  current = null;
}
