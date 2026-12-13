import { useEffect, useSyncExternalStore } from 'react';
import { audio, type TrackId } from './audioEngine.ts';
import { getAudioSettings, subscribeAudioSettings, type AudioSettings } from './settings.ts';

export function useAudioSettings(): AudioSettings {
  return useSyncExternalStore(subscribeAudioSettings, getAudioSettings, getAudioSettings);
}

/** Plays `track` while the calling component is mounted with that value. */
export function useMusic(track: TrackId | null, urgent = false): void {
  useEffect(() => {
    audio.setMusic(track);
  }, [track]);

  useEffect(() => {
    audio.setUrgent(urgent);
  }, [urgent]);

  useEffect(
    () => () => {
      audio.setMusic(null);
      audio.setUrgent(false);
    },
    [],
  );
}
