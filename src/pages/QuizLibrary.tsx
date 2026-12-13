import { useRef, useState, type ChangeEvent } from 'react';
import { PageShell, ErrorBanner } from '../components/PageShell.tsx';
import { Button, LinkButton } from '../components/Button.tsx';
import { deleteQuiz, duplicateQuiz, exportQuiz, importQuiz, restoreSamples, useQuizzes } from '../store/quizStore.ts';
import type { Quiz } from '../game/types.ts';

function download(filename: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const fileName = (quiz: Quiz) => `${quiz.title.replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'quiz'}.quizzo.json`;

export function QuizLibrary() {
  const quizzes = useQuizzes();
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const quiz = importQuiz(await file.text());
      setMessage({ kind: 'ok', text: `Imported “${quiz.title}”.` });
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Import failed.' });
    }
  }

  return (
    <PageShell
      title="Your quizzes"
      subtitle="Saved in this browser. Export a quiz to share it or move it to another device."
      back={{ to: '/', label: 'Home' }}
      actions={
        <>
          <Button variant="ghost" onClick={() => fileInput.current?.click()}>
            ⬆ Import
          </Button>
          <LinkButton to="/quizzes/new">＋ New quiz</LinkButton>
        </>
      }
    >
      <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onImport(e)} aria-label="Import quiz file" />
      {message &&
        (message.kind === 'error' ? (
          <ErrorBanner>{message.text}</ErrorBanner>
        ) : (
          <p role="status" className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 font-semibold text-emerald-100">
            {message.text}
          </p>
        ))}

      {quizzes.length === 0 ? (
        <div className="mt-6 flex flex-col items-start gap-3 text-white/60">
          <p>No quizzes yet.</p>
          <Button variant="ghost" onClick={restoreSamples}>
            Restore sample quizzes
          </Button>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {quizzes.map((quiz) => (
            <li key={quiz.id} className="glass flex flex-wrap items-center gap-4 rounded-3xl p-4">
              <span className="grid size-14 place-items-center rounded-2xl bg-white/10 text-3xl">{quiz.emoji}</span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-black">{quiz.title}</h2>
                <p className="text-white/60">{quiz.questions.length} questions</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <LinkButton to={`/host/${quiz.id}`} size="sm">
                  Host ▶
                </LinkButton>
                <LinkButton to={`/quizzes/${quiz.id}/edit`} variant="ghost" size="sm">
                  Edit
                </LinkButton>
                <Button variant="ghost" size="sm" onClick={() => duplicateQuiz(quiz.id)} aria-label={`Duplicate ${quiz.title}`}>
                  Duplicate
                </Button>
                <Button variant="ghost" size="sm" onClick={() => download(fileName(quiz), exportQuiz(quiz))} aria-label={`Export ${quiz.title}`}>
                  Export
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  aria-label={`Delete ${quiz.title}`}
                  onClick={() => {
                    if (window.confirm(`Delete “${quiz.title}”? This cannot be undone.`)) deleteQuiz(quiz.id);
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
