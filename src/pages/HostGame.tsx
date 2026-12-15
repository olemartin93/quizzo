import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { AudioControls } from '../components/AudioControls.tsx';
import { AnswerGrid } from '../components/AnswerGrid.tsx';
import { answerStyle, AnswerIcon } from '../components/AnswerIcon.tsx';
import { Button } from '../components/Button.tsx';
import { Confetti } from '../components/Confetti.tsx';
import { Countdown } from '../components/Countdown.tsx';
import { JoinQr } from '../components/JoinQr.tsx';
import { Leaderboard } from '../components/Leaderboard.tsx';
import { Logo } from '../components/Logo.tsx';
import { PlayerChip } from '../components/PlayerChip.tsx';
import { QuestionImage } from '../components/QuestionImage.tsx';
import { Podium } from '../components/Podium.tsx';
import { TimerRing } from '../components/TimerRing.tsx';
import { ErrorBanner } from '../components/PageShell.tsx';
import { audio } from '../audio/audioEngine.ts';
import { useMusic } from '../audio/useAudio.ts';
import { useRemaining } from '../hooks/useCountdown.ts';
import { joinUrl, type NetworkMode } from '../net/index.ts';
import { cn } from '../lib/cn.ts';
import type { GameHost, HostSnapshot } from '../game/engine.ts';
import type { TrackId } from '../audio/audioEngine.ts';

interface HostGameProps {
  game: GameHost;
  pin: string;
  mode: NetworkMode;
}

function musicFor(phase: HostSnapshot['phase']): TrackId | null {
  switch (phase) {
    case 'lobby':
    case 'leaderboard':
      return 'lobby';
    case 'countdown':
    case 'question':
      return 'question';
    case 'podium':
      return 'victory';
    default:
      return null;
  }
}

export function HostGame({ game, pin, mode }: HostGameProps) {
  const snap = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const questionRemaining = useRemaining(snap.phase === 'question' ? (snap.question?.endsAt ?? null) : null);
  const url = joinUrl(pin, mode);

  useMusic(musicFor(snap.phase), snap.phase === 'question' && questionRemaining > 0 && questionRemaining <= 5000);

  // Sound cues on phase changes and new players.
  const playerCount = snap.players.length;
  const prevPlayers = useRef(playerCount);
  useEffect(() => {
    if (playerCount > prevPlayers.current) audio.play('join');
    prevPlayers.current = playerCount;
  }, [playerCount]);
  useEffect(() => {
    if (snap.phase === 'reveal') audio.play('reveal');
    if (snap.phase === 'leaderboard') audio.play('whoosh');
    if (snap.phase === 'podium') audio.play('fanfare');
  }, [snap.phase]);

  // Leaving mid-game ends it for everyone, so ask first.
  const inProgress = snap.players.length > 0 && snap.phase !== 'podium' && snap.phase !== 'ended';
  useEffect(() => {
    if (!inProgress) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [inProgress]);

  function run(action: () => { ok: true } | { ok: false; error: string }) {
    audio.unlock();
    const result = action();
    setError(result.ok ? null : result.error);
  }

  const primary: { label: string; action: () => void } | null =
    snap.phase === 'lobby'
      ? { label: `Start game (${playerCount} ${playerCount === 1 ? 'player' : 'players'}) ▶`, action: () => run(() => game.start()) }
      : snap.phase === 'question'
        ? { label: 'Skip ⏭', action: () => run(() => game.skip()) }
        : snap.phase === 'reveal'
          ? {
              label: snap.questionIndex + 1 >= snap.totalQuestions ? 'Show podium 🏆' : 'Scoreboard ▶',
              action: () => run(() => game.next()),
            }
          : snap.phase === 'leaderboard'
            ? { label: 'Next question ▶', action: () => run(() => game.next()) }
            : null;

  // Space / Enter triggers the main action — handy with a presenter clicker.
  const primaryRef = useRef(primary);
  primaryRef.current = primary;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, button, select, a')) return;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        primaryRef.current?.action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function endGame() {
    if (inProgress && !window.confirm('End the game for everyone?')) return;
    game.end();
    navigate('/host');
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <Logo size="sm" />
        <span className="hidden truncate font-display font-bold text-white/70 sm:inline">{snap.quizTitle}</span>
        <span className="ml-auto flex items-center gap-2">
          {snap.phase !== 'lobby' && (
            <span className="glass rounded-xl px-3 py-1.5 font-display font-black tracking-widest" aria-label={`Game PIN ${pin}`}>
              PIN {pin}
            </span>
          )}
          {(snap.phase === 'question' || snap.phase === 'reveal' || snap.phase === 'countdown' || snap.phase === 'leaderboard') && (
            <span className="glass rounded-xl px-3 py-1.5 font-bold">
              {snap.questionIndex + 1} / {snap.totalQuestions}
            </span>
          )}
          <AudioControls />
          <Button variant="ghost" size="sm" onClick={endGame}>
            End
          </Button>
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-8 sm:px-6">
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {snap.phase === 'lobby' && <Lobby snap={snap} pin={pin} url={url} mode={mode} onKick={(id) => game.kick(id)} />}

        {snap.phase === 'countdown' && <HostCountdown snap={snap} />}

        {snap.phase === 'question' && snap.question && (
          <div className="flex flex-1 flex-col gap-6">
            <QuestionCard text={snap.question.text} />
            <div className="flex min-h-0 flex-1 items-center justify-between gap-4">
              <TimerRing remainingMs={questionRemaining} totalMs={snap.question.timeLimit * 1000} />
              {snap.question.image ? (
                <QuestionImage image={snap.question.image} className="flex-1" imgClassName="max-h-[24vh] w-auto" />
              ) : (
                <AnsweredAvatars snap={snap} />
              )}
              <div className="text-center" aria-live="polite">
                <div className="font-display text-5xl font-black tabular-nums">{snap.answeredIds.length}</div>
                <div className="font-bold text-white/60">answers</div>
              </div>
            </div>
            <div className="mt-auto">
              <AnswerGrid answers={snap.question.answers} size={snap.question.image ? 'md' : 'lg'} />
            </div>
          </div>
        )}

        {snap.phase === 'reveal' && snap.question && snap.reveal && (
          <div className="flex flex-1 flex-col gap-6">
            <QuestionCard text={snap.question.text} />
            <RevealChart stats={snap.reveal.stats} correctIndex={snap.reveal.correctIndex} />
            <p className="text-center font-display text-xl font-bold text-white/80" aria-live="polite">
              {snap.reveal.correctCount} of {snap.players.length} got it right
              {snap.reveal.fastest &&
                ` · ⚡ Fastest: ${snap.reveal.fastest.avatar} ${snap.reveal.fastest.nickname} (${(snap.reveal.fastest.timeMs / 1000).toFixed(1)}s)`}
            </p>
            <div className="mt-auto">
              <AnswerGrid answers={snap.question.answers} correctIndex={snap.reveal.correctIndex} stats={snap.reveal.stats} size="lg" />
            </div>
          </div>
        )}

        {snap.phase === 'leaderboard' && (
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center gap-6">
            <h2 className="animate-slide-up text-4xl font-black sm:text-5xl">Scoreboard</h2>
            <Leaderboard entries={snap.standings.slice(0, 5)} />
          </div>
        )}

        {snap.phase === 'podium' && (
          <div className="flex flex-1 flex-col items-center gap-8">
            <Confetti />
            <h2 className="animate-slide-up text-4xl font-black sm:text-5xl">🏆 Final results</h2>
            <Podium podium={snap.standings.slice(0, 3)} />
            {snap.standings.length > 3 && (
              <div className="w-full max-w-2xl">
                <Leaderboard entries={snap.standings.slice(3, 10)} />
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={() => run(() => game.restart())}>
                Play again 🔁
              </Button>
              <Button size="lg" variant="ghost" onClick={() => navigate('/host')}>
                Choose another quiz
              </Button>
            </div>
          </div>
        )}

        {snap.phase === 'ended' && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <h2 className="text-4xl font-black">Game over</h2>
            <p className="text-white/60">{snap.endedReason}</p>
            <Button onClick={() => navigate('/host')}>Back to quizzes</Button>
          </div>
        )}

        {primary && (
          <div className="mt-6 flex justify-center">
            <Button
              size="lg"
              variant={snap.phase === 'question' ? 'ghost' : 'primary'}
              onClick={primary.action}
              disabled={snap.phase === 'lobby' && snap.players.every((p) => !p.connected)}
            >
              {primary.label}
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}

function Lobby({ snap, pin, url, mode, onKick }: { snap: HostSnapshot; pin: string; url: string; mode: NetworkMode; onKick: (id: string) => void }) {
  const [copied, setCopied] = useState(false);
  const displayUrl = url.replace(/^https?:\/\//, '').replace(/\?.*$/, '').replace(/#.*$/, '');
  return (
    <div className="flex flex-1 flex-col items-center gap-8">
      <div className="glass flex w-full max-w-4xl animate-slide-up flex-col items-center gap-6 rounded-[2rem] p-6 sm:flex-row sm:p-8">
        <div className="flex-1 text-center sm:text-left">
          <p className="font-display text-lg font-bold text-white/70 sm:text-xl">
            Join on any device at <span className="text-white">{displayUrl}</span>
            {mode === 'local' && <span className="block text-sm text-amber-200">(same-device mode: open in another tab)</span>}
          </p>
          <p className="mt-2 font-bold tracking-wide text-white/60 uppercase">Game PIN</p>
          <p className="font-display text-7xl font-black tracking-[0.12em] sm:text-8xl" data-testid="game-pin">
            {pin}
          </p>
          <button
            type="button"
            className="mt-3 text-sm font-bold text-mint-400 underline-offset-4 hover:underline"
            onClick={() => {
              void navigator.clipboard?.writeText(url).then(() => setCopied(true));
            }}
          >
            {copied ? 'Link copied ✓' : 'Copy join link'}
          </button>
        </div>
        <JoinQr url={url} className="size-48 rounded-2xl bg-white p-2 sm:size-56" />
      </div>

      <div className="flex w-full flex-col items-center gap-4">
        <p className="font-display text-xl font-bold text-white/70" aria-live="polite">
          {snap.players.length === 0 ? (
            <span className="animate-pulse">Waiting for players…</span>
          ) : (
            <>
              <span className="text-white">{snap.players.length}</span> {snap.players.length === 1 ? 'player' : 'players'} in the lobby
              <span className="ml-2 text-sm text-white/40">(click a name to remove it)</span>
            </>
          )}
        </p>
        <div className="flex max-w-5xl flex-wrap justify-center gap-3">
          {snap.players.map((p) => (
            <PlayerChip key={p.id} player={p} onRemove={() => onKick(p.id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function HostCountdown({ snap }: { snap: HostSnapshot }) {
  const remaining = useRemaining(snap.countdownEndsAt);
  return <Countdown remainingMs={remaining} label={`Question ${snap.questionIndex + 1} of ${snap.totalQuestions}`} />;
}

function QuestionCard({ text }: { text: string }) {
  return (
    <h2 className="animate-pop-in rounded-[2rem] bg-white px-6 py-8 text-center font-display text-3xl font-black text-night-900 shadow-2xl sm:text-5xl">
      {text}
    </h2>
  );
}

function AnsweredAvatars({ snap }: { snap: HostSnapshot }) {
  const answered = snap.players.filter((p) => snap.answeredIds.includes(p.id));
  return (
    <div className="flex min-w-0 flex-1 flex-wrap justify-center gap-1 text-3xl" aria-hidden>
      {answered.slice(0, 30).map((p) => (
        <span key={p.id} className="animate-pop-in" title={p.nickname}>
          {p.avatar}
        </span>
      ))}
    </div>
  );
}

function RevealChart({ stats, correctIndex }: { stats: number[]; correctIndex: number }) {
  const max = Math.max(1, ...stats);
  return (
    <div className="flex h-48 items-end justify-center gap-4 sm:gap-8" aria-hidden>
      {stats.map((count, i) => (
        <div key={i} className="flex w-16 flex-col items-center gap-2 sm:w-24">
          <span className="font-display text-2xl font-black">{count}</span>
          <div
            className={cn('w-full origin-bottom animate-rise rounded-t-xl', answerStyle(i).solid, i !== correctIndex && 'opacity-40')}
            style={{ height: `${Math.max(6, (count / max) * 120)}px`, animationDelay: `${i * 80}ms` }}
          />
          <span className="flex items-center gap-1">
            <AnswerIcon index={i} className="size-7" />
            {i === correctIndex && <span className="text-xl">✓</span>}
          </span>
        </div>
      ))}
    </div>
  );
}
