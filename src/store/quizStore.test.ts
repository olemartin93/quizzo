import {
  deleteQuiz,
  duplicateQuiz,
  exportQuiz,
  getQuiz,
  getQuizzes,
  importQuiz,
  resetQuizCache,
  restoreSamples,
  saveQuiz,
  STORAGE_KEY,
  StorageFullError,
} from './quizStore.ts';
import { SAMPLE_QUIZZES } from './sampleQuizzes.ts';

const draft = {
  title: 'Capitals',
  emoji: '🏙️',
  questions: [{ text: 'Capital of Norway?', answers: ['Oslo', 'Bergen'], correctIndex: 0, timeLimit: 10 }],
};

beforeEach(() => resetQuizCache());

describe('quizStore', () => {
  it('starts with the sample quizzes', () => {
    expect(getQuizzes().map((q) => q.id)).toEqual(SAMPLE_QUIZZES.map((q) => q.id));
  });

  it('creates, updates and deletes quizzes and persists them', () => {
    const created = saveQuiz(draft);
    expect(getQuiz(created.id)?.title).toBe('Capitals');

    saveQuiz({ ...draft, title: 'World capitals' }, created.id);
    resetQuizCache(); // reload from localStorage
    expect(getQuiz(created.id)?.title).toBe('World capitals');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toHaveLength(SAMPLE_QUIZZES.length + 1);

    deleteQuiz(created.id);
    expect(getQuiz(created.id)).toBeNull();
  });

  it('refuses invalid quizzes', () => {
    expect(() => saveQuiz({ ...draft, title: '' })).toThrow('Title is required');
  });

  it('duplicates a quiz', () => {
    const copy = duplicateQuiz('sample-general');
    expect(copy?.title).toBe('General Knowledge (copy)');
    expect(copy?.id).not.toBe('sample-general');
  });

  it('round-trips export and import', () => {
    const quiz = saveQuiz(draft);
    const imported = importQuiz(exportQuiz(quiz));
    expect(imported.id).not.toBe(quiz.id);
    expect(imported).toMatchObject({ title: draft.title, questions: draft.questions });
  });

  it('imports a bare quiz object and reports bad files', () => {
    expect(importQuiz(JSON.stringify(draft)).title).toBe('Capitals');
    expect(() => importQuiz('{nope')).toThrow('not valid JSON');
    expect(() => importQuiz('{"title": "x"}')).toThrow('Could not import quiz: At least one question is required');
  });

  it('drops corrupted entries from storage', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'ok', ...draft }, { id: 'bad', title: '' }, 'junk']));
    expect(getQuizzes().map((q) => q.id)).toEqual(['ok']);
  });

  it('reports a full storage quota without losing existing quizzes', () => {
    const before = getQuizzes().length;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    expect(() => saveQuiz(draft)).toThrow(StorageFullError);
    expect(getQuizzes()).toHaveLength(before);
  });

  it('restores deleted samples', () => {
    deleteQuiz('sample-science');
    restoreSamples();
    expect(getQuiz('sample-science')).not.toBeNull();
  });
});
