import { validateQuiz } from './quizValidation.ts';

const question = { text: 'Q?', answers: ['a', 'b'], correctIndex: 0, timeLimit: 20 };

describe('validateQuiz', () => {
  it('accepts and trims a valid quiz', () => {
    const result = validateQuiz({
      title: '  My quiz ',
      emoji: ' 🎯 ',
      questions: [{ ...question, text: ' Why? ', answers: [' yes', 'no '] }],
    });
    expect(result).toEqual({
      ok: true,
      quiz: { title: 'My quiz', emoji: '🎯', questions: [{ text: 'Why?', answers: ['yes', 'no'], correctIndex: 0, timeLimit: 20 }] },
    });
  });

  it('defaults the emoji', () => {
    const result = validateQuiz({ title: 'T', questions: [question] });
    expect(result.ok && result.quiz.emoji).toBe('❓');
  });

  it.each([
    [null, 'Invalid quiz data'],
    [{ title: '', questions: [question] }, 'Title is required'],
    [{ title: 'T', questions: [] }, 'At least one question is required'],
    [{ title: 'T', questions: [{ ...question, text: ' ' }] }, 'Question 1: text is required'],
    [{ title: 'T', questions: [{ ...question, answers: ['only one'] }] }, 'Question 1: needs 2-4 answers'],
    [{ title: 'T', questions: [{ ...question, answers: ['a', 'b', 'c', 'd', 'e'] }] }, 'Question 1: needs 2-4 answers'],
    [{ title: 'T', questions: [{ ...question, answers: ['a', ''] }] }, 'Question 1: answers cannot be empty'],
    [{ title: 'T', questions: [{ ...question, correctIndex: 2 }] }, 'Question 1: mark one answer as correct'],
    [{ title: 'T', questions: [question, { ...question, timeLimit: 3 }] }, 'Question 2: time limit must be 5-120 seconds'],
    [{ title: 'T', questions: [{ ...question, timeLimit: 7.5 }] }, 'Question 1: time limit must be 5-120 seconds'],
  ])('rejects %j', (input, error) => {
    expect(validateQuiz(input)).toEqual({ ok: false, error });
  });
});
