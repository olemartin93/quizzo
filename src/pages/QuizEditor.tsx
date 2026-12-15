import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageShell, ErrorBanner } from '../components/PageShell.tsx';
import { Button } from '../components/Button.tsx';
import { AnswerIcon, answerStyle } from '../components/AnswerIcon.tsx';
import { ImagePicker } from '../components/ImagePicker.tsx';
import { QuestionImage } from '../components/QuestionImage.tsx';
import { getQuiz, saveQuiz } from '../store/quizStore.ts';
import { emptyQuestion, emptyQuiz, fromForm, moveItem, toForm, TIME_LIMIT_OPTIONS, type QuestionForm, type QuizForm } from '../lib/quizForm.ts';
import { MAX_ALT_LENGTH, MAX_ANSWER_LENGTH, MAX_QUESTION_LENGTH, MAX_QUESTIONS, MAX_TITLE_LENGTH } from '../game/quizValidation.ts';
import { cn } from '../lib/cn.ts';

const EMOJI_CHOICES = ['🎯', '🌍', '🔬', '⚡', '🎬', '🎵', '⚽', '🍕', '📚', '🧠', '🚀', '🐾'];

export function QuizEditor() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const existing = quizId ? getQuiz(quizId) : null;
  const [form, setForm] = useState<QuizForm>(() => (existing ? toForm(existing) : emptyQuiz()));
  const [error, setError] = useState<string | null>(null);
  /** Key of the question whose image picker is open. */
  const [pickingFor, setPickingFor] = useState<string | null>(null);
  const pickingQuestion = form.questions.find((q) => q.key === pickingFor) ?? null;

  if (quizId && !existing) {
    return (
      <PageShell title="Quiz not found" back={{ to: '/quizzes', label: 'Quizzes' }}>
        <p className="text-white/60">This quiz doesn't exist on this device.</p>
      </PageShell>
    );
  }

  const patchQuestion = (index: number, patch: Partial<QuestionForm>) =>
    setForm((f) => ({ ...f, questions: f.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)) }));

  function save(event: FormEvent) {
    event.preventDefault();
    const result = fromForm(form);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    try {
      saveQuiz(result.quiz, quizId);
      navigate('/quizzes');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the quiz.');
    }
  }

  return (
    <PageShell title={existing ? 'Edit quiz' : 'New quiz'} back={{ to: '/quizzes', label: 'Quizzes' }}>
      <form onSubmit={save} className="flex flex-col gap-5" noValidate>
        <div className="glass flex flex-col gap-4 rounded-3xl p-5">
          <label className="flex flex-col gap-2 font-bold">
            Quiz title
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              maxLength={MAX_TITLE_LENGTH}
              placeholder="My awesome quiz"
              className="rounded-2xl bg-white px-4 py-3 font-display text-xl font-bold text-night-900"
            />
          </label>
          <fieldset>
            <legend className="mb-2 font-bold">Icon</legend>
            <div className="flex flex-wrap gap-2">
              {EMOJI_CHOICES.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-pressed={form.emoji === emoji}
                  onClick={() => setForm((f) => ({ ...f, emoji }))}
                  className={cn('size-11 rounded-xl text-2xl transition', form.emoji === emoji ? 'bg-brand-500' : 'bg-white/10 hover:bg-white/20')}
                >
                  {emoji}
                </button>
              ))}
              <input
                value={EMOJI_CHOICES.includes(form.emoji) ? '' : form.emoji}
                onChange={(e) => setForm((f) => ({ ...f, emoji: e.target.value || '🎯' }))}
                placeholder="Other"
                aria-label="Custom emoji"
                maxLength={4}
                className="w-20 rounded-xl bg-white/10 px-2 text-center text-xl"
              />
            </div>
          </fieldset>
        </div>

        {form.questions.map((q, qi) => (
          <fieldset key={q.key} className="glass flex animate-slide-up flex-col gap-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="font-display text-xl font-black">Question {qi + 1}</legend>
              <div className="flex gap-1">
                <IconButton label="Move up" disabled={qi === 0} onClick={() => setForm((f) => ({ ...f, questions: moveItem(f.questions, qi, qi - 1) }))}>↑</IconButton>
                <IconButton
                  label="Move down"
                  disabled={qi === form.questions.length - 1}
                  onClick={() => setForm((f) => ({ ...f, questions: moveItem(f.questions, qi, qi + 1) }))}
                >
                  ↓
                </IconButton>
                <IconButton
                  label="Duplicate question"
                  disabled={form.questions.length >= MAX_QUESTIONS}
                  onClick={() =>
                    setForm((f) => {
                      const copy = { ...q, key: emptyQuestion().key, answers: [...q.answers] };
                      return { ...f, questions: [...f.questions.slice(0, qi + 1), copy, ...f.questions.slice(qi + 1)] };
                    })
                  }
                >
                  ⧉
                </IconButton>
                <IconButton
                  label="Delete question"
                  disabled={form.questions.length === 1}
                  onClick={() => setForm((f) => ({ ...f, questions: f.questions.filter((_, i) => i !== qi) }))}
                >
                  🗑
                </IconButton>
              </div>
            </div>
            <textarea
              value={q.text}
              onChange={(e) => patchQuestion(qi, { text: e.target.value })}
              maxLength={MAX_QUESTION_LENGTH}
              rows={2}
              placeholder="Type your question…"
              aria-label={`Question ${qi + 1} text`}
              className="resize-y rounded-2xl bg-white px-4 py-3 text-center font-display text-xl font-bold text-night-900"
            />
            {q.image ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-black/20 p-3 sm:flex-row sm:items-start">
                <QuestionImage image={q.image} imgClassName="max-h-44 w-auto" className="sm:max-w-[50%]" linkCredit />
                <div className="flex w-full flex-1 flex-col gap-2">
                  <label className="flex flex-col gap-1 text-sm font-bold">
                    Image description (for screen readers)
                    <input
                      value={q.image.alt}
                      maxLength={MAX_ALT_LENGTH}
                      onChange={(e) => q.image && patchQuestion(qi, { image: { ...q.image, alt: e.target.value } })}
                      aria-label={`Question ${qi + 1} image description`}
                      className="rounded-xl bg-white/10 px-3 py-2 font-normal"
                    />
                  </label>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setPickingFor(q.key)}>
                      Change image
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => patchQuestion(qi, { image: null })} aria-label={`Remove image from question ${qi + 1}`}>
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPickingFor(q.key)}
                className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/20 py-3 font-bold text-white/70 transition hover:border-white/40 hover:text-white"
              >
                🖼️ Add image <span className="font-normal text-white/40">(optional)</span>
              </button>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {q.answers.map((answer, ai) => {
                const correct = q.correctIndex === ai;
                return (
                  <div key={ai} className={cn('flex items-center gap-2 rounded-2xl p-2 pl-3', answerStyle(ai).solid, !answer && 'opacity-70')}>
                    <AnswerIcon index={ai} className="size-7" />
                    <input
                      value={answer}
                      onChange={(e) => patchQuestion(qi, { answers: q.answers.map((a, j) => (j === ai ? e.target.value : a)) })}
                      maxLength={MAX_ANSWER_LENGTH}
                      placeholder={ai < 2 ? `Answer ${ai + 1}` : `Answer ${ai + 1} (optional)`}
                      aria-label={`Question ${qi + 1} answer ${ai + 1}`}
                      className="min-w-0 flex-1 rounded-xl bg-black/20 px-3 py-2 font-bold text-white placeholder:text-white/60"
                    />
                    <button
                      type="button"
                      role="radio"
                      aria-checked={correct}
                      aria-label={`Mark answer ${ai + 1} as correct`}
                      onClick={() => patchQuestion(qi, { correctIndex: ai })}
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-full border-2 text-xl font-black transition',
                        correct ? 'border-white bg-white text-emerald-600' : 'border-white/60 text-transparent hover:text-white/60',
                      )}
                    >
                      ✓
                    </button>
                  </div>
                );
              })}
            </div>
            <label className="flex items-center gap-3 font-bold">
              ⏱ Time limit
              <select
                value={q.timeLimit}
                onChange={(e) => patchQuestion(qi, { timeLimit: Number(e.target.value) })}
                className="rounded-xl bg-white/10 px-3 py-2 font-bold"
              >
                {TIME_LIMIT_OPTIONS.map((s) => (
                  <option key={s} value={s} className="text-night-900">
                    {s} seconds
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
        ))}

        <Button
          variant="ghost"
          size="lg"
          disabled={form.questions.length >= MAX_QUESTIONS}
          onClick={() => setForm((f) => ({ ...f, questions: [...f.questions, emptyQuestion()] }))}
        >
          ＋ Add question
        </Button>


        <div className="sticky bottom-4 z-10 flex flex-col gap-3">
          {error && <ErrorBanner>{error}</ErrorBanner>}
          <Button type="submit" size="lg" className="w-full">
            Save quiz 💾
          </Button>
        </div>
      </form>
      {pickingQuestion && (
        <ImagePicker
          initialQuery={pickingQuestion.text.replace(/[?!.]+$/, '').slice(0, 100)}
          onClose={() => setPickingFor(null)}
          onPick={(image) => {
            setForm((f) => ({ ...f, questions: f.questions.map((q) => (q.key === pickingQuestion.key ? { ...q, image } : q)) }));
            setPickingFor(null);
          }}
        />
      )}
    </PageShell>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 place-items-center rounded-xl bg-white/10 font-bold transition hover:bg-white/20 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
