import { MAX_IMAGE_DATA_URL_LENGTH, validateImage, validateQuiz } from './quizValidation.ts';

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

describe('validateImage', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';

  it('accepts compressed data URLs and https links', () => {
    expect(validateImage({ src: png, alt: ' A  cat ' })).toEqual({ ok: true, image: { src: png, alt: 'A cat', credit: null } });
    expect(validateImage({ src: 'https://upload.wikimedia.org/a.jpg', alt: '' }).ok).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'http://example.org/a.jpg',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    'data:text/html;base64,PGgxPmhpPC9oMT4=',
    'data:image/png;base64,not base64!',
    'not a url',
  ])('rejects %s', (src) => {
    expect(validateImage({ src, alt: '' }).ok).toBe(false);
  });

  it('rejects oversized data URLs', () => {
    const big = `data:image/png;base64,${'A'.repeat(MAX_IMAGE_DATA_URL_LENGTH)}`;
    expect(validateImage({ src: big })).toEqual({ ok: false, error: 'image is too large' });
  });

  it('cleans credits and drops non-https source links', () => {
    const result = validateImage({
      src: png,
      alt: 'x',
      credit: { author: 'Ann', license: 'CC BY 4.0', provider: 'Openverse', sourceUrl: 'javascript:alert(1)' },
    });
    expect(result).toEqual({ ok: true, image: { src: png, alt: 'x', credit: { author: 'Ann', license: 'CC BY 4.0', provider: 'Openverse', sourceUrl: '' } } });
  });

  it('is applied to question images inside quizzes', () => {
    expect(validateQuiz({ title: 'T', questions: [{ ...question, image: { src: 'http://x.org/a.png' } }] })).toEqual({
      ok: false,
      error: 'Question 1: image must be an uploaded picture or an https link',
    });
    const ok = validateQuiz({ title: 'T', questions: [{ ...question, image: { src: png, alt: 'p' } }] });
    expect(ok.ok && ok.quiz.questions[0]?.image).toEqual({ src: png, alt: 'p', credit: null });
  });
});
