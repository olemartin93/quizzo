import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { AnswerGrid } from './AnswerGrid.tsx';
import { AnswerIcon, answerStyle } from './AnswerIcon.tsx';
import { AnimatedNumber } from './AnimatedNumber.tsx';
import { Button, LinkButton } from './Button.tsx';
import { Confetti } from './Confetti.tsx';
import { Countdown } from './Countdown.tsx';
import { Leaderboard } from './Leaderboard.tsx';
import { PlayerChip } from './PlayerChip.tsx';
import { QuestionImage } from './QuestionImage.tsx';
import { Podium } from './Podium.tsx';
import { TimerRing } from './TimerRing.tsx';
import { audio, type TrackId } from '../audio/audioEngine.ts';
import { useMusic } from '../audio/useAudio.ts';
import { performanceClock, useRemaining } from '../hooks/useCountdown.ts';
import { scorePoints } from '../game/scoring.ts';
import { cn } from '../lib/cn.ts';
import type { PlayerView as View, Welcome } from '../game/types.ts';

interface PlayerViewProps {
  view: View;
  /** `performance.now()` deadline for countdown/question phases. */
  deadline: number | null;
  me: Welcome;
  onAnswer: (index: number) => void;
  onLeave: () => void;
}

function musicFor(phase: View['phase']): TrackId | null {
  if (phase === 'lobby') return 'lobby';
  if (phase === 'countdown' || phase === 'question') return 'question';
  if (phase === 'podium') return 'victory';
  return null;
}

/** Renders whatever the host says this player's screen should show. */
export function PlayerView({ view, deadline, me, onAnswer, onLeave }: PlayerViewProps) {
  const remaining = useRemaining(view.phase === 'question' || view.phase === 'countdown' ? deadline : null, performanceClock);
  useMusic(musicFor(view.phase), view.phase === 'question' && view.answeredIndex === null && remaining > 0 && remaining <= 5000);

  switch (view.phase) {
    case 'lobby':
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <div className="animate-float text-8xl">{me.avatar}</div>
          <h2 className="text-3xl font-black">You're in, {me.nickname}!</h2>
          <p className="animate-pulse text-lg text-white/60">See your name on the big screen? Get ready…</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.players.map((p) => (
              <PlayerChip key={p.id} player={p} highlight={p.id === me.playerId} />
            ))}
          </div>
        </div>
      );

    case 'countdown':
      return <Countdown remainingMs={remaining} label={`Question ${view.index + 1} of ${view.total}`} />;

    case 'question':
      return <QuestionScreen view={view} remaining={remaining} onAnswer={onAnswer} />;

    case 'result':
      return <ResultScreen view={view} />;

    case 'leaderboard': {
      const inTop = view.top.some((s) => s.id === me.playerId);
      return (
        <div className="flex flex-1 flex-col items-center gap-5 pt-4">
          <h2 className="text-3xl font-black">Scoreboard</h2>
          <Leaderboard entries={view.top} highlightId={me.playerId} />
          {!inTop && view.me && (
            <>
              <span className="text-white/40">⋯</span>
              <Leaderboard entries={[view.me]} highlightId={me.playerId} />
            </>
          )}
          <p className="mt-auto animate-pulse text-white/60">Next question coming up…</p>
        </div>
      );
    }

    case 'podium': {
      const onPodium = view.me !== null && view.me.rank <= 3;
      return (
        <div className="flex flex-1 flex-col items-center gap-6 pt-4 text-center">
          {onPodium && <Confetti pieces={100} />}
          <h2 className="text-3xl font-black">🏆 Final results</h2>
          <Podium podium={view.podium} />
          {view.me && (
            <p className="animate-slide-up text-xl font-bold [animation-delay:2.4s]">
              You finished <span className="text-brand-400">#{view.me.rank}</span> of {view.totalPlayers} with{' '}
              <span className="text-brand-400">{view.me.score.toLocaleString()}</span> points!
            </p>
          )}
          <LinkButton to="/" variant="ghost">
            Back to home
          </LinkButton>
        </div>
      );
    }

    case 'ended':
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div className="text-7xl">👋</div>
          <h2 className="text-3xl font-black">Game over</h2>
          <p className="text-white/60">{view.reason}</p>
          <div className="flex gap-3">
            <Button onClick={onLeave}>Join another game</Button>
            <Link to="/" className="self-center font-bold text-white/60 hover:text-white">
              Home
            </Link>
          </div>
        </div>
      );
  }
}

function QuestionScreen({ view, remaining, onAnswer }: { view: Extract<View, { phase: 'question' }>; remaining: number; onAnswer: (index: number) => void }) {
  const timeLimitMs = view.timeLimit * 1000;
  const picked = view.answeredIndex;
  const potential = scorePoints(timeLimitMs - remaining, timeLimitMs);
  const timeUp = remaining <= 0;

  // Number keys 1–4 answer.
  const answerRef = useRef(onAnswer);
  answerRef.current = onAnswer;
  useEffect(() => {
    if (picked !== null) return;
    const onKey = (event: KeyboardEvent) => {
      const n = Number(event.key);
      if (Number.isInteger(n) && n >= 1 && n <= view.answers.length) {
        audio.play('lockIn');
        answerRef.current(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked, view.answers.length]);

  // Ticks during the last seconds.
  const seconds = Math.ceil(remaining / 1000);
  useEffect(() => {
    if (picked === null && seconds > 0 && seconds <= 5) audio.play('tick');
  }, [seconds, picked]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-4">
        <TimerRing remainingMs={remaining} totalMs={timeLimitMs} className="size-20" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white/50">
            Question {view.index + 1} of {view.total}
          </p>
          <h2 className="font-display text-xl font-black sm:text-2xl">{view.text}</h2>
        </div>
      </div>

      {picked === null ? (
        <>
          {view.image && <QuestionImage image={view.image} imgClassName="max-h-[20vh] w-auto" />}
          <p className="text-center font-display font-extrabold text-mint-400" aria-live="off" data-testid="potential-points">
            {timeUp ? "⏰ Time's up!" : `⚡ Up to ${potential.toLocaleString()} points — be quick!`}
          </p>
          <div className="mt-auto">
            <AnswerGrid
              answers={view.answers}
              size={view.image ? 'md' : 'lg'}
              onPick={(i) => {
                if (timeUp) return;
                audio.play('lockIn');
                onAnswer(i);
              }}
            />
          </div>
        </>
      ) : (
        <div className="flex flex-1 animate-pop-in flex-col items-center justify-center gap-4 text-center">
          <div className={cn('grid size-32 place-items-center rounded-[2rem]', answerStyle(picked).tile)}>
            <AnswerIcon index={picked} className="size-20" />
          </div>
          <h2 className="text-3xl font-black">Locked in!</h2>
          <p className="text-white/60">Waiting for the others… 🤞</p>
        </div>
      )}
    </div>
  );
}

function ResultScreen({ view }: { view: Extract<View, { phase: 'result' }> }) {
  const { result } = view;
  useEffect(() => {
    audio.play(result.correct ? 'correct' : 'wrong');
  }, [result.correct]);

  const headline = result.correct ? 'Correct!' : result.answered ? 'Not quite!' : "Time's up!";
  const correctText = view.answers[view.correctIndex];

  return (
    <div
      className={cn(
        'flex flex-1 animate-pop-in flex-col items-center justify-center gap-4 rounded-[2rem] p-6 text-center',
        result.correct ? 'bg-emerald-500/25 ring-2 ring-emerald-400/50' : 'bg-rose-500/20 ring-2 ring-rose-400/40',
      )}
      data-testid="result"
    >
      <div className="text-8xl">{result.correct ? '🎉' : result.answered ? '😬' : '⏰'}</div>
      <h2 className="text-4xl font-black">{headline}</h2>
      {result.correct ? (
        <p className="font-display text-4xl font-black text-emerald-300">
          +<AnimatedNumber value={result.pointsEarned} from={0} />
        </p>
      ) : (
        correctText && (
          <p className="flex items-center gap-2 text-lg text-white/80">
            Answer: <AnswerIcon index={view.correctIndex} className="size-6" /> <strong>{correctText}</strong>
          </p>
        )
      )}
      {result.correct && result.timeMs !== null && <p className="text-white/60">answered in {(result.timeMs / 1000).toFixed(1)}s</p>}
      {result.streak >= 2 && <p className="rounded-full bg-orange-500/30 px-4 py-1 font-bold">🔥 {result.streak} in a row!</p>}
      <div className="mt-2 rounded-2xl bg-black/25 px-5 py-3 font-bold">
        <p className="text-2xl">
          #{result.rank} <span className="text-base text-white/60">of {result.totalPlayers}</span> ·{' '}
          <AnimatedNumber value={result.score} /> pts
        </p>
        {result.behind ? (
          <p className="text-white/70">
            {result.behind.points.toLocaleString()} pts behind {result.behind.nickname}
          </p>
        ) : (
          result.rank === 1 && <p className="text-amber-300">You're in the lead! 👑</p>
        )}
      </div>
    </div>
  );
}
