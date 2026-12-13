import type { Question, QuizDraft } from './types.ts';

export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 4;
export const MIN_TIME_LIMIT = 5;
export const MAX_TIME_LIMIT = 120;
export const MAX_QUESTIONS = 100;
export const MAX_TITLE_LENGTH = 80;
export const MAX_QUESTION_LENGTH = 200;
export const MAX_ANSWER_LENGTH = 80;
export const DEFAULT_EMOJI = '❓';

export type ValidationResult = { ok: true; quiz: QuizDraft } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateQuestion(raw: unknown, label: string): { ok: true; question: Question } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: `${label}: invalid question` };
  const { text, answers, correctIndex, timeLimit } = raw;

  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: `${label}: text is required` };
  if (text.trim().length > MAX_QUESTION_LENGTH)
    return { ok: false, error: `${label}: text must be at most ${MAX_QUESTION_LENGTH} characters` };
  if (!Array.isArray(answers) || answers.length < MIN_ANSWERS || answers.length > MAX_ANSWERS)
    return { ok: false, error: `${label}: needs ${MIN_ANSWERS}-${MAX_ANSWERS} answers` };

  const cleaned: string[] = [];
  for (const answer of answers) {
    if (typeof answer !== 'string' || !answer.trim()) return { ok: false, error: `${label}: answers cannot be empty` };
    if (answer.trim().length > MAX_ANSWER_LENGTH)
      return { ok: false, error: `${label}: answers must be at most ${MAX_ANSWER_LENGTH} characters` };
    cleaned.push(answer.trim());
  }

  if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= cleaned.length)
    return { ok: false, error: `${label}: mark one answer as correct` };
  if (
    typeof timeLimit !== 'number' ||
    !Number.isInteger(timeLimit) ||
    timeLimit < MIN_TIME_LIMIT ||
    timeLimit > MAX_TIME_LIMIT
  )
    return { ok: false, error: `${label}: time limit must be ${MIN_TIME_LIMIT}-${MAX_TIME_LIMIT} seconds` };

  return { ok: true, question: { text: text.trim(), answers: cleaned, correctIndex, timeLimit } };
}

/** Validates untrusted quiz input (editor form, imported JSON) and returns a cleaned copy. */
export function validateQuiz(raw: unknown): ValidationResult {
  if (!isRecord(raw)) return { ok: false, error: 'Invalid quiz data' };
  const { title, emoji, questions } = raw;

  if (typeof title !== 'string' || !title.trim()) return { ok: false, error: 'Title is required' };
  if (title.trim().length > MAX_TITLE_LENGTH)
    return { ok: false, error: `Title must be at most ${MAX_TITLE_LENGTH} characters` };
  if (!Array.isArray(questions) || questions.length === 0)
    return { ok: false, error: 'At least one question is required' };
  if (questions.length > MAX_QUESTIONS) return { ok: false, error: `A quiz can have at most ${MAX_QUESTIONS} questions` };

  const cleaned: Question[] = [];
  for (const [i, q] of questions.entries()) {
    const result = validateQuestion(q, `Question ${i + 1}`);
    if (!result.ok) return result;
    cleaned.push(result.question);
  }

  const cleanEmoji = typeof emoji === 'string' && emoji.trim() ? [...emoji.trim()].slice(0, 2).join('') : DEFAULT_EMOJI;
  return { ok: true, quiz: { title: title.trim(), emoji: cleanEmoji, questions: cleaned } };
}
