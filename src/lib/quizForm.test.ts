import { emptyQuiz, fromForm, moveItem, toForm } from './quizForm.ts';

describe('quiz form', () => {
  it('pads answers to four slots and round-trips', () => {
    const quiz = { title: 'T', emoji: '🎯', questions: [{ text: 'Q', answers: ['a', 'b'], correctIndex: 1, timeLimit: 10 }] };
    const form = toForm(quiz);
    expect(form.questions[0]?.answers).toEqual(['a', 'b', '', '']);
    expect(fromForm(form)).toEqual({ ok: true, quiz });
  });

  it('drops blank answers and remaps the correct index', () => {
    const form = emptyQuiz();
    form.title = 'Quiz';
    form.questions = [{ key: 'k', text: 'Q?', answers: ['', 'yes', ' ', 'no'], correctIndex: 3, timeLimit: 20, image: null }];
    expect(fromForm(form)).toEqual({
      ok: true,
      quiz: { title: 'Quiz', emoji: '🎯', questions: [{ text: 'Q?', answers: ['yes', 'no'], correctIndex: 1, timeLimit: 20 }] },
    });
  });

  it('explains what is missing', () => {
    const form = emptyQuiz();
    form.title = 'Quiz';
    form.questions[0] = { key: 'k', text: 'Q?', answers: ['only', '', '', ''], correctIndex: 0, timeLimit: 20, image: null };
    expect(fromForm(form)).toEqual({ ok: false, error: 'Question 1: fill in at least 2 answers' });

    form.questions[0] = { key: 'k', text: 'Q?', answers: ['a', 'b', '', ''], correctIndex: 2, timeLimit: 20, image: null };
    expect(fromForm(form)).toEqual({ ok: false, error: 'Question 1: mark one of the filled-in answers as correct' });

    form.questions[0] = { key: 'k', text: '', answers: ['a', 'b', '', ''], correctIndex: 0, timeLimit: 20, image: null };
    expect(fromForm(form)).toEqual({ ok: false, error: 'Question 1: text is required' });
  });

  it('keeps question images', () => {
    const image = { src: 'https://example.org/a.jpg', alt: 'A cat', credit: null };
    const quiz = { title: 'T', emoji: '🎯', questions: [{ text: 'Q', answers: ['a', 'b'], correctIndex: 0, timeLimit: 10, image }] };
    const form = toForm(quiz);
    expect(form.questions[0]?.image).toEqual(image);
    expect(fromForm(form)).toEqual({ ok: true, quiz });
  });

  it('moves items', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });
});
