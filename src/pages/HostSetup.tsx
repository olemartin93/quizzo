import { Link, useNavigate } from 'react-router';
import { PageShell } from '../components/PageShell.tsx';
import { Button, LinkButton } from '../components/Button.tsx';
import { useQuizzes } from '../store/quizStore.ts';
import { audio } from '../audio/audioEngine.ts';
import { getNetworkMode } from '../net/index.ts';

export function HostSetup() {
  const quizzes = useQuizzes();
  const navigate = useNavigate();
  const local = getNetworkMode() === 'local';

  return (
    <PageShell
      title="Host a game"
      subtitle="Pick a quiz. Players join on their own devices with the game PIN."
      back={{ to: '/', label: 'Home' }}
      actions={<LinkButton to="/quizzes/new" variant="ghost">＋ New quiz</LinkButton>}
    >
      {local && (
        <p className="mb-4 rounded-2xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-amber-100">
          Same-device mode: players must join from other tabs of this browser.{' '}
          <a href="?net=p2p#/host" className="font-bold underline">Switch to online play</a>
        </p>
      )}
      {quizzes.length === 0 ? (
        <p className="text-white/60">
          No quizzes yet. <Link to="/quizzes/new" className="font-bold text-brand-400 underline">Create one</Link> to get started!
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {quizzes.map((quiz, i) => (
            <li key={quiz.id} className="glass flex animate-slide-up flex-col gap-4 rounded-3xl p-5" style={{ animationDelay: `${i * 50}ms` }}>
              <div className="flex items-center gap-4">
                <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/10 text-4xl">{quiz.emoji}</span>
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-black">{quiz.title}</h2>
                  <p className="text-white/60">
                    {quiz.questions.length} {quiz.questions.length === 1 ? 'question' : 'questions'} · ~
                    {Math.max(1, Math.round(quiz.questions.reduce((t, q) => t + q.timeLimit + 8, 0) / 60))} min
                  </p>
                </div>
              </div>
              <Button
                size="md"
                aria-label={`Host ${quiz.title}`}
                onClick={() => {
                  audio.unlock();
                  navigate(`/host/${quiz.id}`);
                }}
              >
                Host this quiz ▶
              </Button>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
