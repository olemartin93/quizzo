import { effectiveAnswerTime, pointsForAnswer, scorePoints, streakBonus, LATENCY_TOLERANCE_MS } from './scoring.ts';

describe('scorePoints', () => {
  it('awards 1000 for an instant answer and 500 at the buzzer', () => {
    expect(scorePoints(0, 20_000)).toBe(1000);
    expect(scorePoints(20_000, 20_000)).toBe(500);
    expect(scorePoints(10_000, 20_000)).toBe(750);
  });

  it('clamps out-of-range times', () => {
    expect(scorePoints(-500, 10_000)).toBe(1000);
    expect(scorePoints(99_999, 10_000)).toBe(500);
  });

  it('handles a zero time limit', () => {
    expect(scorePoints(100, 0)).toBe(1000);
  });
});

describe('streakBonus', () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 100],
    [3, 200],
    [6, 500],
    [20, 500],
  ])('streak %i → +%i', (streak, bonus) => {
    expect(streakBonus(streak)).toBe(bonus);
  });
});

describe('pointsForAnswer', () => {
  it('gives nothing for wrong answers', () => {
    expect(pointsForAnswer(false, 0, 10_000, 0)).toBe(0);
  });

  it('adds speed points and streak bonus', () => {
    expect(pointsForAnswer(true, 0, 10_000, 3)).toBe(1200);
  });
});

describe('effectiveAnswerTime', () => {
  const base = { timeLimitMs: 20_000 };

  it('trusts the client time when it is within the round trip', () => {
    expect(effectiveAnswerTime({ ...base, hostElapsedMs: 3000, clientElapsedMs: 2700, rttMs: 300 })).toBe(2700);
  });

  it('never lets the client claim more than the host observed', () => {
    expect(effectiveAnswerTime({ ...base, hostElapsedMs: 3000, clientElapsedMs: 9000, rttMs: 100 })).toBe(3000);
  });

  it('limits how much faster than observed a client can claim to be', () => {
    const t = effectiveAnswerTime({ ...base, hostElapsedMs: 5000, clientElapsedMs: 0, rttMs: 200 });
    expect(t).toBe(5000 - 200 - LATENCY_TOLERANCE_MS);
  });

  it('falls back to the host time for non-finite client values', () => {
    expect(effectiveAnswerTime({ ...base, hostElapsedMs: 4000, clientElapsedMs: Number.NaN, rttMs: 0 })).toBe(4000);
  });

  it('stays within [0, timeLimit]', () => {
    expect(effectiveAnswerTime({ ...base, hostElapsedMs: 25_000, clientElapsedMs: 25_000, rttMs: 0 })).toBe(20_000);
    expect(effectiveAnswerTime({ ...base, hostElapsedMs: -10, clientElapsedMs: -10, rttMs: 0 })).toBe(0);
  });
});
