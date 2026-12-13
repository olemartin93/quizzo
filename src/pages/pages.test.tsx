import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { JoinForm } from './PlayerPage.tsx';
import { QuizEditor } from './QuizEditor.tsx';
import { QuizLibrary } from './QuizLibrary.tsx';
import { getQuizzes, resetQuizCache } from '../store/quizStore.ts';

beforeEach(() => resetQuizCache());

describe('JoinForm', () => {
  it('submits pin, nickname and avatar', async () => {
    const onJoin = vi.fn();
    render(
      <MemoryRouter>
        <JoinForm initialPin="" error={null} busy={false} onJoin={onJoin} />
      </MemoryRouter>,
    );
    await userEvent.type(screen.getByLabelText('Game PIN'), '12a3456');
    await userEvent.type(screen.getByLabelText('Nickname', { exact: true }), 'Ada');
    await userEvent.click(screen.getByRole('button', { name: 'Avatar 🐙' }));
    await userEvent.click(screen.getByRole('button', { name: /Join as/ }));
    expect(onJoin).toHaveBeenCalledWith({ pin: '123456', nickname: 'Ada', avatar: '🐙' });
  });

  it('shows join errors', () => {
    render(
      <MemoryRouter>
        <JoinForm initialPin="1" error="Game not found. Check the PIN!" busy={false} onJoin={vi.fn()} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Game not found');
  });
});

describe('QuizEditor', () => {
  function renderEditor(path = '/quizzes/new') {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/quizzes/new" element={<QuizEditor />} />
          <Route path="/quizzes/:quizId/edit" element={<QuizEditor />} />
          <Route path="/quizzes" element={<p>Library</p>} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('validates and saves a new quiz', async () => {
    renderEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Save quiz 💾' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Question 1: fill in at least 2 answers');

    await userEvent.type(screen.getByLabelText('Quiz title'), 'Pets');
    await userEvent.type(screen.getByLabelText('Question 1 text'), 'Which one barks?');
    await userEvent.type(screen.getByLabelText('Question 1 answer 1'), 'Cat');
    await userEvent.type(screen.getByLabelText('Question 1 answer 2'), 'Dog');
    await userEvent.click(screen.getByRole('radio', { name: 'Mark answer 2 as correct' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save quiz 💾' }));

    expect(screen.getByText('Library')).toBeInTheDocument();
    const saved = getQuizzes().find((q) => q.title === 'Pets');
    expect(saved?.questions).toEqual([{ text: 'Which one barks?', answers: ['Cat', 'Dog'], correctIndex: 1, timeLimit: 20 }]);
  });

  it('edits an existing quiz', async () => {
    renderEditor('/quizzes/sample-general/edit');
    const title = screen.getByLabelText('Quiz title');
    await userEvent.clear(title);
    await userEvent.type(title, 'Trivia Night');
    await userEvent.click(screen.getAllByRole('button', { name: 'Delete question' })[0] as HTMLElement);
    await userEvent.click(screen.getByRole('button', { name: 'Save quiz 💾' }));
    const quiz = getQuizzes().find((q) => q.id === 'sample-general');
    expect(quiz?.title).toBe('Trivia Night');
    expect(quiz?.questions).toHaveLength(5);
  });
});

describe('QuizLibrary', () => {
  it('lists, duplicates and deletes quizzes', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <MemoryRouter>
        <QuizLibrary />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'General Knowledge' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Duplicate General Knowledge' }));
    expect(screen.getByRole('heading', { name: 'General Knowledge (copy)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete General Knowledge (copy)' }));
    expect(screen.queryByRole('heading', { name: 'General Knowledge (copy)' })).not.toBeInTheDocument();
  });
});
