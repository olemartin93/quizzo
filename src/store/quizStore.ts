import { useSyncExternalStore } from 'react';
import { validateQuiz } from '../game/quizValidation.ts';
import { randomId } from '../lib/random.ts';
import { SAMPLE_QUIZZES } from './sampleQuizzes.ts';
import type { Quiz, QuizDraft, QuizSummary } from '../game/types.ts';

// Quizzes live in the host's browser (localStorage). They can be exported to
// and imported from JSON files to move them between devices or share them.

export const STORAGE_KEY = 'quizzo.quizzes.v2';
const EXPORT_FORMAT = 'quizzo-quiz';

const listeners = new Set<() => void>();
let cache: Quiz[] | null = null;

function readStorage(): Quiz[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return structuredClone(SAMPLE_QUIZZES);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return structuredClone(SAMPLE_QUIZZES);
    const quizzes: Quiz[] = [];
    for (const item of parsed) {
      const result = validateQuiz(item);
      const id = (item as { id?: unknown }).id;
      if (result.ok && typeof id === 'string') quizzes.push({ id, ...result.quiz });
    }
    return quizzes;
  } catch {
    return structuredClone(SAMPLE_QUIZZES);
  }
}

export class StorageFullError extends Error {
  override name = 'StorageFullError';
}

function write(quizzes: Quiz[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(quizzes));
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)) {
      throw new StorageFullError(
        "This browser's quiz storage is full. Remove some images or delete quizzes you don't need (export them first to keep a copy).",
      );
    }
    throw error;
  }
  cache = quizzes;
  for (const listener of listeners) listener();
}

export function getQuizzes(): Quiz[] {
  cache ??= readStorage();
  return cache;
}

export function getQuiz(id: string): Quiz | null {
  return getQuizzes().find((q) => q.id === id) ?? null;
}

export function summarize(quiz: Quiz): QuizSummary {
  return { id: quiz.id, title: quiz.title, emoji: quiz.emoji, questionCount: quiz.questions.length };
}

/** Creates (no id) or updates a quiz. Throws with a readable message if invalid. */
export function saveQuiz(draft: QuizDraft, id?: string): Quiz {
  const result = validateQuiz(draft);
  if (!result.ok) throw new Error(result.error);
  const quizzes = getQuizzes();
  if (id && quizzes.some((q) => q.id === id)) {
    const quiz = { id, ...result.quiz };
    write(quizzes.map((q) => (q.id === id ? quiz : q)));
    return quiz;
  }
  const quiz = { id: id ?? randomId(), ...result.quiz };
  write([...quizzes, quiz]);
  return quiz;
}

export function deleteQuiz(id: string): void {
  write(getQuizzes().filter((q) => q.id !== id));
}

export function duplicateQuiz(id: string): Quiz | null {
  const quiz = getQuiz(id);
  if (!quiz) return null;
  return saveQuiz({ ...quiz, title: `${quiz.title} (copy)`.slice(0, 80) });
}

export function restoreSamples(): void {
  const quizzes = getQuizzes();
  const missing = SAMPLE_QUIZZES.filter((s) => !quizzes.some((q) => q.id === s.id));
  write([...quizzes, ...structuredClone(missing)]);
}

export function exportQuiz(quiz: Quiz): string {
  const { title, emoji, questions } = quiz;
  return JSON.stringify({ format: EXPORT_FORMAT, version: 1, quiz: { title, emoji, questions } }, null, 2);
}

/** Imports a quiz from exported JSON (or a bare quiz object). Returns the saved quiz. */
export function importQuiz(json: string): Quiz {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const candidate =
    typeof data === 'object' && data !== null && (data as Record<string, unknown>)['format'] === EXPORT_FORMAT
      ? (data as Record<string, unknown>)['quiz']
      : data;
  const result = validateQuiz(candidate);
  if (!result.ok) throw new Error(`Could not import quiz: ${result.error}`);
  return saveQuiz(result.quiz);
}

export function subscribeQuizzes(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useQuizzes(): Quiz[] {
  return useSyncExternalStore(subscribeQuizzes, getQuizzes, getQuizzes);
}

/** For tests: forget the in-memory cache. */
export function resetQuizCache(): void {
  cache = null;
}

// Keep tabs in sync when quizzes are edited in another tab.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    for (const listener of listeners) listener();
  });
}
