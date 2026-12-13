import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AudioControls } from '../components/AudioControls.tsx';
import { Button } from '../components/Button.tsx';
import { Logo } from '../components/Logo.tsx';
import { ErrorBanner } from '../components/PageShell.tsx';
import { PlayerView } from '../components/PlayerView.tsx';
import { usePlayerGame, savedPlayerSession, type JoinDetails } from '../hooks/usePlayerGame.ts';
import { AVATARS, randomAvatar, randomNickname } from '../lib/avatars.ts';
import { audio } from '../audio/audioEngine.ts';
import { cn } from '../lib/cn.ts';
import { MAX_NICKNAME_LENGTH } from '../game/protocol.ts';

export function PlayerPage() {
  const { state, join, answer, leave } = usePlayerGame();
  const [searchParams] = useSearchParams();
  const pinFromUrl = searchParams.get('pin') ?? '';

  // Reloading mid-game rejoins automatically as the same player.
  const autoJoined = useRef(false);
  useEffect(() => {
    if (autoJoined.current) return;
    autoJoined.current = true;
    const saved = savedPlayerSession();
    if (saved && (!pinFromUrl || pinFromUrl === saved.pin)) void join(saved);
  }, [join, pinFromUrl]);

  if (state.stage === 'idle' || state.stage === 'joining') {
    return (
      <JoinForm
        initialPin={pinFromUrl}
        error={state.stage === 'idle' ? state.error : null}
        busy={state.stage === 'joining'}
        onJoin={(details) => {
          audio.unlock();
          void join(details);
        }}
      />
    );
  }

  if (state.stage === 'lost') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <div className="text-7xl">📡</div>
        <h1 className="text-3xl font-black">Lost connection to the game</h1>
        <p className="max-w-sm text-white/60">The host may have closed the game, or your network dropped.</p>
        <div className="flex gap-3">
          <Button onClick={() => void join(state.details)}>Try to rejoin</Button>
          <Button variant="ghost" onClick={leave}>
            Leave
          </Button>
        </div>
      </div>
    );
  }

  const { welcome, view, deadline, reconnecting } = state;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-3 px-4 py-3">
        <span className="text-3xl">{welcome.avatar}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-black">{welcome.nickname}</span>
          <span className="block truncate text-sm text-white/50">{welcome.quizTitle}</span>
        </span>
        <AudioControls />
      </header>
      {reconnecting && (
        <p className="mx-4 animate-pulse rounded-xl bg-amber-400/15 px-3 py-2 text-center font-bold text-amber-100" role="status">
          Reconnecting…
        </p>
      )}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-6">
        {view ? (
          <PlayerView view={view} deadline={deadline} me={welcome} onAnswer={answer} onLeave={leave} />
        ) : (
          <p className="m-auto animate-pulse text-white/60">Connecting…</p>
        )}
      </main>
    </div>
  );
}

interface JoinFormProps {
  initialPin: string;
  error: string | null;
  busy: boolean;
  onJoin: (details: JoinDetails) => void;
}

export function JoinForm({ initialPin, error, busy, onJoin }: JoinFormProps) {
  const [pin, setPin] = useState(initialPin);
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(randomAvatar);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    onJoin({ pin: pin.trim(), nickname: nickname.trim(), avatar });
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6">
      <div className="flex items-center justify-between">
        <Logo size="sm" />
        <AudioControls />
      </div>
      <form onSubmit={submit} className="glass mt-8 flex animate-slide-up flex-col gap-5 rounded-[2rem] p-6">
        <h1 className="text-center text-3xl font-black">Join a game</h1>
        <label className="flex flex-col gap-2 font-bold">
          Game PIN
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="123456"
            required
            minLength={6}
            autoFocus={!initialPin}
            className="rounded-2xl bg-white px-4 py-3 text-center font-display text-3xl font-black tracking-[0.3em] text-night-900 placeholder:text-slate-300"
          />
        </label>
        <div className="flex flex-col gap-2">
          <label htmlFor="nickname" className="font-bold">
            Nickname
          </label>
          <span className="flex gap-2">
            <input
              id="nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={MAX_NICKNAME_LENGTH}
              placeholder="QuizWizard"
              required
              autoComplete="nickname"
              autoFocus={Boolean(initialPin)}
              className="min-w-0 flex-1 rounded-2xl bg-white px-4 py-3 font-display text-xl font-bold text-night-900 placeholder:text-slate-300"
            />
            <button
              type="button"
              onClick={() => setNickname(randomNickname())}
              className="rounded-2xl border border-white/15 bg-white/10 px-4 text-2xl transition hover:bg-white/20"
              aria-label="Random nickname"
              title="Random nickname"
            >
              🎲
            </button>
          </span>
        </div>
        <fieldset>
          <legend className="mb-2 font-bold">Pick your character</legend>
          <div className="grid grid-cols-6 gap-2">
            {AVATARS.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => setAvatar(a)}
                aria-pressed={a === avatar}
                aria-label={`Avatar ${a}`}
                className={cn(
                  'aspect-square rounded-xl text-2xl transition sm:text-3xl',
                  a === avatar ? 'scale-110 bg-brand-500 shadow-lg shadow-brand-500/40' : 'bg-white/10 hover:bg-white/20',
                )}
              >
                {a}
              </button>
            ))}
          </div>
        </fieldset>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? 'Joining…' : `Join as ${avatar}`}
        </Button>
      </form>
      <Link to="/" className="mt-6 text-center text-sm font-bold text-white/50 hover:text-white">
        ← Back to home
      </Link>
    </div>
  );
}
