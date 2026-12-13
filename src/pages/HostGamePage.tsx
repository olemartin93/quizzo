import { useState } from 'react';
import { useParams } from 'react-router';
import { PageShell, ErrorBanner } from '../components/PageShell.tsx';
import { Button, LinkButton } from '../components/Button.tsx';
import { useHostGame } from '../hooks/useHostGame.ts';
import { getQuiz } from '../store/quizStore.ts';
import { HostGame } from './HostGame.tsx';

export function HostGamePage() {
  const { quizId = '' } = useParams();
  // Read once: edits to the quiz shouldn't change a game in progress.
  const [quiz] = useState(() => getQuiz(quizId));
  const [attempt, setAttempt] = useState(0);
  const connection = useHostGame(quiz, attempt);

  if (!quiz) {
    return (
      <PageShell title="Quiz not found" back={{ to: '/host', label: 'Pick a quiz' }}>
        <p className="text-white/60">This quiz doesn't exist on this device any more.</p>
      </PageShell>
    );
  }

  if (connection.status === 'connecting') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
        <div className="size-16 animate-spin rounded-full border-4 border-white/20 border-t-brand-400" />
        <p className="animate-pulse font-display text-xl font-bold text-white/80">Opening the game room…</p>
      </div>
    );
  }

  if (connection.status === 'error') {
    return (
      <PageShell title="Couldn't open the game" back={{ to: '/host', label: 'Pick a quiz' }}>
        <div className="flex flex-col items-start gap-4">
          <ErrorBanner>{connection.error}</ErrorBanner>
          <div className="flex gap-2">
            <Button onClick={() => setAttempt((a) => a + 1)}>Try again</Button>
            <LinkButton to="/host" variant="ghost">Back</LinkButton>
          </div>
        </div>
      </PageShell>
    );
  }

  return <HostGame game={connection.game} pin={connection.pin} mode={connection.mode} />;
}
