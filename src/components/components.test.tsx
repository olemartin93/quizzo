import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AnswerGrid } from './AnswerGrid.tsx';
import { Leaderboard } from './Leaderboard.tsx';
import { Podium } from './Podium.tsx';
import { TimerRing } from './TimerRing.tsx';
import { PlayerView } from './PlayerView.tsx';
import type { PlayerView as View, Standing, Welcome } from '../game/types.ts';

const standing = (id: string, rank: number, score: number, extra: Partial<Standing> = {}): Standing => ({
  id,
  rank,
  previousRank: null,
  nickname: id.toUpperCase(),
  avatar: '🦊',
  score,
  streak: 0,
  ...extra,
});

describe('AnswerGrid', () => {
  it('lets a player pick an answer', async () => {
    const onPick = vi.fn();
    render(<AnswerGrid answers={['Oslo', 'Bergen']} onPick={onPick} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hexagon: Bergen' }));
    expect(onPick).toHaveBeenCalledWith(1);
  });

  it('disables picking once an answer is chosen', () => {
    render(<AnswerGrid answers={['A', 'B']} onPick={vi.fn()} picked={0} />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });

  it('marks the correct answer and shows counts after the reveal', () => {
    render(<AnswerGrid answers={['A', 'B', 'C']} correctIndex={2} stats={[1, 0, 5]} />);
    expect(screen.getByLabelText('Correct answer')).toBeInTheDocument();
    expect(screen.getByLabelText('5 answers')).toBeInTheDocument();
  });
});

describe('Leaderboard', () => {
  it('shows ranks, movement and streaks', () => {
    render(
      <Leaderboard
        entries={[standing('a', 1, 2000, { previousRank: 3, streak: 3 }), standing('b', 2, 1500, { previousRank: 1 })]}
        highlightId="b"
      />,
    );
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0] as HTMLElement).getByLabelText('Up 2')).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText('🔥3')).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByLabelText('Down 1')).toBeInTheDocument();
  });
});

describe('Podium', () => {
  it('orders spots 2nd · 1st · 3rd', () => {
    render(<Podium podium={[standing('gold', 1, 3), standing('silver', 2, 2), standing('bronze', 3, 1)]} />);
    const names = screen.getAllByText(/GOLD|SILVER|BRONZE/).map((el) => el.textContent);
    expect(names).toEqual(['SILVER', 'GOLD', 'BRONZE']);
  });
});

describe('TimerRing', () => {
  it('announces whole seconds left', () => {
    render(<TimerRing remainingMs={4200} totalMs={20_000} />);
    expect(screen.getByRole('timer')).toHaveAccessibleName('5 seconds left');
  });
});

describe('PlayerView', () => {
  const me: Welcome = { playerId: 'me', nickname: 'Ada', avatar: '🦊', quizTitle: 'Quiz', questionCount: 3 };
  const renderView = (view: View, onAnswer = vi.fn()) =>
    render(
      <MemoryRouter>
        <PlayerView view={view} deadline={performance.now() + 10_000} me={me} onAnswer={onAnswer} onLeave={vi.fn()} />
      </MemoryRouter>,
    );

  it('shows the question with live potential points and accepts number keys', async () => {
    const onAnswer = vi.fn();
    renderView(
      { phase: 'question', index: 0, total: 3, text: 'Best shape?', answers: ['Star', 'Hex'], timeLimit: 20, image: null, remainingMs: 20_000, answeredIndex: null },
      onAnswer,
    );
    expect(screen.getByRole('heading', { name: 'Best shape?' })).toBeInTheDocument();
    expect(screen.getByTestId('potential-points')).toHaveTextContent(/Up to \d/);
    await userEvent.keyboard('2');
    expect(onAnswer).toHaveBeenCalledWith(1);
  });

  it('shows "locked in" after answering', () => {
    renderView({ phase: 'question', index: 0, total: 3, text: 'Q', answers: ['A', 'B'], timeLimit: 20, image: null, remainingMs: 10_000, answeredIndex: 0 });
    expect(screen.getByText('Locked in!')).toBeInTheDocument();
  });

  it('shows a wrong-answer result with the gap to the next player', () => {
    renderView({
      phase: 'result',
      index: 0,
      total: 3,
      correctIndex: 1,
      answers: ['Sydney', 'Canberra'],
      answeredIndex: 0,
      result: {
        answered: true,
        correct: false,
        pointsEarned: 0,
        timeMs: 1200,
        streak: 0,
        score: 400,
        rank: 2,
        totalPlayers: 5,
        behind: { nickname: 'Bob', points: 350 },
      },
    });
    const result = screen.getByTestId('result');
    expect(result).toHaveTextContent('Not quite!');
    expect(result).toHaveTextContent('Canberra');
    expect(result).toHaveTextContent('350 pts behind Bob');
  });

  it('shows the player below the top five on the scoreboard', () => {
    renderView({
      phase: 'leaderboard',
      index: 1,
      total: 3,
      top: [1, 2, 3, 4, 5].map((n) => standing(`p${n}`, n, 1000 - n)),
      me: standing('me', 9, 10, { nickname: 'Ada' }),
    });
    expect(screen.getAllByRole('list', { name: 'Leaderboard' })).toHaveLength(2);
    expect(screen.getByText('Ada')).toBeInTheDocument();
  });

  it('shows the final placement', () => {
    renderView({ phase: 'podium', podium: [standing('me', 1, 3000, { nickname: 'Ada' })], me: standing('me', 1, 3000), totalPlayers: 4 });
    expect(screen.getByText(/You finished/)).toHaveTextContent('You finished #1 of 4 with 3,000 points!');
  });
});
