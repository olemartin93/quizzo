import { useEffect, useRef, useState } from 'react';
import { audio } from '../audio/audioEngine.ts';
import { updateAudioSettings } from '../audio/settings.ts';
import { useAudioSettings } from '../audio/useAudio.ts';
import { cn } from '../lib/cn.ts';

/** Speaker button with a popover for music, sound effects and volume. */
export function AudioControls({ className }: { className?: string }) {
  const settings = useAudioSettings();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const silent = (!settings.music && !settings.effects) || settings.volume === 0;

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        aria-label="Sound settings"
        aria-expanded={open}
        onClick={() => {
          audio.unlock();
          setOpen((o) => !o);
        }}
        className="grid size-11 place-items-center rounded-2xl border border-white/15 bg-white/5 text-xl transition hover:bg-white/10"
      >
        {silent ? '🔇' : settings.music ? '🎵' : '🔊'}
      </button>
      {open && (
        <div className="glass absolute right-0 z-50 mt-2 w-64 animate-pop-in rounded-2xl bg-night-800/95 p-4 text-sm">
          <Toggle label="Background music" checked={settings.music} onChange={(music) => updateAudioSettings({ music })} />
          <Toggle label="Sound effects" checked={settings.effects} onChange={(effects) => updateAudioSettings({ effects })} />
          <label className="mt-3 block font-bold">
            Volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => updateAudioSettings({ volume: Number(e.target.value) })}
              className="mt-2 w-full accent-brand-500"
            />
          </label>
        </div>
      )}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between py-1.5 font-bold">
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="relative h-6 w-11 rounded-full bg-white/20 transition peer-checked:bg-brand-500 peer-focus-visible:outline-2 peer-focus-visible:outline-mint-400 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5"
      />
    </label>
  );
}
