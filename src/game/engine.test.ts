import { ANSWER_GRACE_MS, COUNTDOWN_MS, GameHost, MAX_PLAYERS, PING_INTERVAL_MS } from './engine.ts';
import { FakeNetwork } from '../test/fakeNetwork.ts';
import type { QuizDraft } from './types.ts';

const quiz: QuizDraft = {
  title: 'Test quiz',
  emoji: '🧪',
  questions: [
    { text: 'One?', answers: ['a', 'b', 'c', 'd'], correctIndex: 1, timeLimit: 10 },
    { text: 'Two?', answers: ['x', 'y'], correctIndex: 0, timeLimit: 20 },
  ],
};

function setup() {
  const net = new FakeNetwork();
  const host = new GameHost(quiz, net);
  const join = (conn: string, nickname: string, sessionId = `session-${conn}`) => {
    host.handleMessage(conn, { type: 'join', nickname, avatar: '🦊', sessionId });
    const welcome = net.messages(conn).find((m) => m.type === 'welcome');
    return welcome?.type === 'welcome' ? welcome.playerId : null;
  };
  const answer = (conn: string, answerIndex: number, elapsedMs = 0) =>
    host.handleMessage(conn, { type: 'answer', questionIndex: host.getSnapshot().questionIndex, answerIndex, elapsedMs });
  /** Start the game (or advance) and run through the countdown. */
  const toQuestion = () => {
    vi.advanceTimersByTime(COUNTDOWN_MS);
    expect(host.getSnapshot().phase).toBe('question');
  };
  return { net, host, join, answer, toQuestion };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('joining', () => {
  it('welcomes players and broadcasts the lobby', () => {
    const { net, host, join } = setup();
    const ada = join('c1', 'Ada');
    join('c2', 'Bob');

    expect(ada).toEqual(expect.any(String));
    expect(net.messages('c1')[0]).toMatchObject({ type: 'welcome', nickname: 'Ada', quizTitle: 'Test quiz', questionCount: 2 });
    const lobby = net.lastView('c1');
    expect(lobby.phase).toBe('lobby');
    expect(lobby.phase === 'lobby' && lobby.players.map((p) => p.nickname)).toEqual(['Ada', 'Bob']);
    expect(host.getSnapshot().players).toHaveLength(2);
  });

  it('rejects empty and duplicate nicknames', () => {
    const { net, join } = setup();
    join('c1', 'Ada');
    join('c2', '  ada ');
    join('c3', '   ');
    expect(net.last('c2')).toEqual({ type: 'rejected', error: 'That nickname is taken — try another one.' });
    expect(net.last('c3')).toEqual({ type: 'rejected', error: 'Pick a nickname first!' });
  });

  it('rejects players once the game is full', () => {
    const { net, join } = setup();
    for (let i = 0; i < MAX_PLAYERS; i++) join(`c${i}`, `P${i}`);
    join('extra', 'Late');
    expect(net.last('extra')).toEqual({ type: 'rejected', error: 'This game is full.' });
  });

  it('ignores malformed messages', () => {
    const { host } = setup();
    host.handleMessage('c1', { type: 'join', nickname: 42 });
    host.handleMessage('c1', 'garbage');
    expect(host.getSnapshot().players).toHaveLength(0);
  });

  it('removes players who leave the lobby', () => {
    const { host, join } = setup();
    join('c1', 'Ada');
    host.handleDisconnect('c1');
    expect(host.getSnapshot().players).toHaveLength(0);
  });

  it('lets the host kick a player', () => {
    const { net, host, join } = setup();
    const id = join('c1', 'Troll');
    host.kick(id ?? '');
    expect(net.lastView('c1')).toEqual({ phase: 'ended', reason: 'You were removed from the game by the host.' });
    expect(net.disconnected).toContain('c1');
    expect(host.getSnapshot().players).toHaveLength(0);
  });
});

describe('game flow', () => {
  it('cannot start without players', () => {
    const { host } = setup();
    expect(host.start()).toEqual({ ok: false, error: 'No players have joined yet.' });
  });

  it('plays a full game with speed scoring, streaks and a podium', () => {
    const { net, host, join, answer, toQuestion } = setup();
    const ada = join('c1', 'Ada');
    const bob = join('c2', 'Bob');

    expect(host.start()).toEqual({ ok: true });
    expect(net.lastView('c1')).toMatchObject({ phase: 'countdown', index: 0, total: 2, remainingMs: COUNTDOWN_MS });

    toQuestion();
    const q = net.lastView('c1');
    expect(q).toMatchObject({ phase: 'question', text: 'One?', answers: ['a', 'b', 'c', 'd'], answeredIndex: null });

    // Ada answers correctly after 2s, Bob answers wrong after 5s.
    vi.advanceTimersByTime(2000);
    answer('c1', 1, 2000);
    expect(net.lastView('c1')).toMatchObject({ phase: 'question', answeredIndex: 1 });
    expect(host.getSnapshot().answeredIds).toEqual([ada]);

    vi.advanceTimersByTime(3000);
    answer('c2', 0, 5000);

    // Everyone answered → reveal immediately.
    const snap = host.getSnapshot();
    expect(snap.phase).toBe('reveal');
    expect(snap.reveal).toEqual({
      correctIndex: 1,
      stats: [1, 1, 0, 0],
      correctCount: 1,
      fastest: { nickname: 'Ada', avatar: '🦊', timeMs: 2000 },
    });

    const adaResult = net.lastView('c1');
    expect(adaResult).toMatchObject({
      phase: 'result',
      correctIndex: 1,
      answeredIndex: 1,
      result: { answered: true, correct: true, pointsEarned: 900, score: 900, streak: 1, rank: 1, totalPlayers: 2, behind: null },
    });
    expect(net.lastView('c2')).toMatchObject({
      phase: 'result',
      result: { answered: true, correct: false, pointsEarned: 0, score: 0, rank: 2, behind: { nickname: 'Ada', points: 900 } },
    });

    // Leaderboard
    expect(host.next()).toEqual({ ok: true });
    expect(net.lastView('c2')).toMatchObject({
      phase: 'leaderboard',
      top: [
        { nickname: 'Ada', score: 900, rank: 1, previousRank: null },
        { nickname: 'Bob', score: 0, rank: 2, previousRank: null },
      ],
      me: { id: bob },
    });

    // Question 2: both correct; Ada gets a streak bonus.
    host.next();
    toQuestion();
    vi.advanceTimersByTime(10_000);
    answer('c1', 0, 10_000); // 750 + 100 streak
    answer('c2', 0, 10_000); // 750
    expect(host.getSnapshot().phase).toBe('reveal');
    expect(net.lastView('c1')).toMatchObject({ result: { pointsEarned: 850, score: 1750, streak: 2 } });
    host.next();
    expect(net.lastView('c1')).toMatchObject({ phase: 'podium' });
    expect(host.getSnapshot().standings.map((s) => [s.nickname, s.previousRank])).toEqual([
      ['Ada', 1],
      ['Bob', 2],
    ]);

    const podium = net.lastView('c1');
    expect(podium).toMatchObject({
      phase: 'podium',
      totalPlayers: 2,
      podium: [{ id: ada, score: 1750 }, { id: bob, score: 750 }],
      me: { id: ada, rank: 1 },
    });
    expect(host.next()).toEqual({ ok: false, error: 'Nothing to advance to right now.' });
  });

  it('restarts from the podium with the same players and fresh scores', () => {
    const { net, host, join, answer, toQuestion } = setup();
    join('c1', 'Ada');
    join('c2', 'Bob');
    expect(host.restart().ok).toBe(false);
    host.start();
    for (let q = 0; q < quiz.questions.length; q++) {
      if (q > 0) host.next();
      toQuestion();
      answer('c1', quiz.questions[q]?.correctIndex ?? 0);
      answer('c2', 0);
      host.next();
    }
    host.handleDisconnect('c2');
    expect(host.getSnapshot().phase).toBe('podium');
    expect(host.restart()).toEqual({ ok: true });
    const snap = host.getSnapshot();
    expect(snap.phase).toBe('lobby');
    expect(snap.players.map((p) => p.nickname)).toEqual(['Ada']);
    expect(snap.standings[0]).toMatchObject({ score: 0, streak: 0, previousRank: null });
    expect(net.lastView('c1')).toMatchObject({ phase: 'lobby' });
    expect(host.start()).toEqual({ ok: true });
  });

  it('closes the question when time runs out, marking non-answers', () => {
    const { net, host, join, toQuestion } = setup();
    join('c1', 'Ada');
    host.start();
    toQuestion();
    vi.advanceTimersByTime(10_000 + ANSWER_GRACE_MS - 1);
    expect(host.getSnapshot().phase).toBe('question');
    vi.advanceTimersByTime(1);
    expect(host.getSnapshot().phase).toBe('reveal');
    expect(net.lastView('c1')).toMatchObject({ result: { answered: false, correct: false, pointsEarned: 0 } });
  });

  it('lets the host skip a question', () => {
    const { host, join, toQuestion } = setup();
    join('c1', 'Ada');
    host.start();
    expect(host.skip().ok).toBe(false);
    toQuestion();
    expect(host.skip()).toEqual({ ok: true });
    expect(host.getSnapshot().phase).toBe('reveal');
  });

  it('ignores late, duplicate, invalid and wrong-question answers', () => {
    const { net, host, join, answer, toQuestion } = setup();
    join('c1', 'Ada');
    join('c2', 'Bob');
    host.start();
    answer('c1', 1); // during countdown
    toQuestion();
    host.handleMessage('c1', { type: 'answer', questionIndex: 1, answerIndex: 1, elapsedMs: 0 });
    answer('c1', 9); // out of range
    expect(host.getSnapshot().answeredIds).toEqual([]);

    answer('c1', 0, 100);
    answer('c1', 1, 100); // duplicate — keeps the first answer
    expect(net.lastView('c1')).toMatchObject({ answeredIndex: 0 });
    expect(host.getSnapshot().answeredIds).toHaveLength(1);
  });

  it('ends the question early when the last unanswered player disconnects', () => {
    const { host, join, answer, toQuestion } = setup();
    join('c1', 'Ada');
    join('c2', 'Bob');
    host.start();
    toQuestion();
    answer('c1', 1);
    host.handleDisconnect('c2');
    expect(host.getSnapshot().phase).toBe('reveal');
    expect(host.getSnapshot().players.find((p) => p.nickname === 'Bob')?.connected).toBe(false);
  });

  it('ending the game notifies everyone', () => {
    const { net, host, join } = setup();
    join('c1', 'Ada');
    host.end();
    expect(net.lastView('c1')).toEqual({ phase: 'ended', reason: 'The host ended the game.' });
    join('c9', 'Late');
    expect(net.last('c9')).toEqual({ type: 'rejected', error: 'This game is already over.' });
  });
});

describe('reconnecting and late joining', () => {
  it('restores a returning player by session id mid-game', () => {
    const { net, host, join, answer, toQuestion } = setup();
    const ada = join('c1', 'Ada', 'ada-session');
    join('c2', 'Bob');
    host.start();
    toQuestion();
    answer('c1', 1, 500);
    host.handleDisconnect('c1');
    expect(host.getSnapshot().players.find((p) => p.id === ada)?.connected).toBe(false);

    const rejoined = join('c1b', 'Ada', 'ada-session');
    expect(rejoined).toBe(ada);
    expect(net.lastView('c1b')).toMatchObject({ phase: 'question', answeredIndex: 1 });
    expect(host.getSnapshot().players.find((p) => p.id === ada)?.connected).toBe(true);
  });

  it('drops the old connection when the same session joins twice', () => {
    const { net, join } = setup();
    join('c1', 'Ada', 's');
    join('c2', 'Ada', 's');
    expect(net.disconnected).toEqual(['c1']);
  });

  it('allows late joiners during the game', () => {
    const { net, host, join, toQuestion } = setup();
    join('c1', 'Ada');
    host.start();
    toQuestion();
    join('c2', 'Late');
    expect(net.lastView('c2')).toMatchObject({ phase: 'question', text: 'One?' });
  });
});

describe('question images', () => {
  it('sends the image with the question, and drops it once the player has answered', () => {
    const image = { src: 'data:image/png;base64,iVBORw0KGgo=', alt: 'A tower', credit: null };
    const net = new FakeNetwork();
    const host = new GameHost({ ...quiz, questions: [{ ...quiz.questions[0]!, image }] }, net);
    host.handleMessage('c1', { type: 'join', nickname: 'Ada', avatar: '🦊', sessionId: 's1' });
    host.handleMessage('c2', { type: 'join', nickname: 'Bob', avatar: '🦊', sessionId: 's2' });
    host.start();
    vi.advanceTimersByTime(COUNTDOWN_MS);

    expect(net.lastView('c1')).toMatchObject({ phase: 'question', image });
    expect(host.getSnapshot().question?.image).toEqual(image);

    host.handleMessage('c1', { type: 'answer', questionIndex: 0, answerIndex: 1, elapsedMs: 100 });
    expect(net.lastView('c1')).toMatchObject({ phase: 'question', answeredIndex: 1, image: null });
  });

  it('sends null for questions without an image', () => {
    const { net, host, join, toQuestion } = setup();
    join('c1', 'Ada');
    host.start();
    toQuestion();
    expect(net.lastView('c1')).toMatchObject({ image: null });
  });
});

describe('latency compensation', () => {
  it('measures round-trip time and credits laggy players', () => {
    const { net, host, join, toQuestion } = setup();
    join('c1', 'Ada');
    join('c2', 'Bob');

    // Ping every player; Ada answers the ping 400 ms later.
    vi.advanceTimersByTime(PING_INTERVAL_MS);
    const ping = net.last('c1');
    expect(ping?.type).toBe('ping');
    vi.advanceTimersByTime(400);
    host.handleMessage('c1', { type: 'pong', sentAt: ping?.type === 'ping' ? ping.sentAt : 0 });
    // A forged pong timestamp is ignored.
    host.handleMessage('c2', { type: 'pong', sentAt: 1 });

    host.start();
    toQuestion();
    // Host sees both answers after 3000 ms, but Ada reports a 2700 ms reaction time.
    vi.advanceTimersByTime(3000);
    host.handleMessage('c1', { type: 'answer', questionIndex: 0, answerIndex: 1, elapsedMs: 2700 });
    host.handleMessage('c2', { type: 'answer', questionIndex: 0, answerIndex: 1, elapsedMs: 1 });

    expect(net.lastView('c1')).toMatchObject({ result: { timeMs: 2700 } });
    // Bob has no RTT measurement, so he gets at most the small tolerance.
    expect(net.lastView('c2')).toMatchObject({ result: { timeMs: 2750 } });
  });
});
