import { validateQuiz, MAX_ANSWERS } from '../game/quizValidation.ts';
import { randomId } from './random.ts';
import type { Question, QuizDraft, QuizImage } from '../game/types.ts';

// Editor form model: always four answer slots; empty ones are dropped on save.

export interface QuestionForm {
  key: string;
  text: string;
  answers: string[];
  correctIndex: number;
  timeLimit: number;
  image: QuizImage | null;
}

export interface QuizForm {
  title: string;
  emoji: string;
  questions: QuestionForm[];
}

export const TIME_LIMIT_OPTIONS = [5, 10, 15, 20, 30, 45, 60, 90, 120] as const;

export function emptyQuestion(): QuestionForm {
  return { key: randomId(6), text: '', answers: ['', '', '', ''], correctIndex: 0, timeLimit: 20, image: null };
}

export function emptyQuiz(): QuizForm {
  return { title: '', emoji: '🎯', questions: [emptyQuestion()] };
}

export function toForm(quiz: QuizDraft): QuizForm {
  return {
    title: quiz.title,
    emoji: quiz.emoji,
    questions: quiz.questions.map((q) => ({
      key: randomId(6),
      text: q.text,
      answers: [...q.answers, '', '', '', ''].slice(0, MAX_ANSWERS),
      correctIndex: q.correctIndex,
      timeLimit: q.timeLimit,
      image: q.image ?? null,
    })),
  };
}

export type FormResult = { ok: true; quiz: QuizDraft } | { ok: false; error: string };

/** Turns the form into a validated quiz, dropping blank answers and remapping the correct one. */
export function fromForm(form: QuizForm): FormResult {
  const questions: Question[] = [];
  for (const [i, q] of form.questions.entries()) {
    const kept = q.answers.map((text, index) => ({ text: text.trim(), index })).filter((a) => a.text);
    if (kept.length < 2) return { ok: false, error: `Question ${i + 1}: fill in at least 2 answers` };
    const correctIndex = kept.findIndex((a) => a.index === q.correctIndex);
    if (correctIndex === -1) return { ok: false, error: `Question ${i + 1}: mark one of the filled-in answers as correct` };
    const question: Question = { text: q.text, answers: kept.map((a) => a.text), correctIndex, timeLimit: q.timeLimit };
    if (q.image) question.image = q.image;
    questions.push(question);
  }
  return validateQuiz({ title: form.title, emoji: form.emoji, questions });
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return [...items];
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  if (item !== undefined) copy.splice(to, 0, item);
  return copy;
}
