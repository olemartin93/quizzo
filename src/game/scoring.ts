// Speed-based scoring, calculated by the host the moment an answer arrives.

/** Max points for an instant correct answer; the slowest correct answer earns half. */
export const MAX_POINTS = 1000;
export const STREAK_BONUS_STEP = 100;
export const MAX_STREAK_BONUS = 500;
/** Extra latency slack (ms) a player's self-reported answer time may claim. */
export const LATENCY_TOLERANCE_MS = 250;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 1000 points at 0 ms, falling linearly to 500 points at the time limit. */
export function scorePoints(timeMs: number, timeLimitMs: number): number {
  if (timeLimitMs <= 0) return MAX_POINTS;
  const ratio = clamp(timeMs / timeLimitMs, 0, 1);
  return Math.round(MAX_POINTS * (1 - ratio / 2));
}

/** +100 for every consecutive correct answer after the first, capped at +500. */
export function streakBonus(streak: number): number {
  return clamp((streak - 1) * STREAK_BONUS_STEP, 0, MAX_STREAK_BONUS);
}

export interface AnswerTiming {
  /** Time between the host sending the question and receiving the answer. */
  hostElapsedMs: number;
  /** Reaction time measured on the player's device (untrusted). */
  clientElapsedMs: number;
  /** Measured round-trip time to this player. */
  rttMs: number;
  timeLimitMs: number;
}

/**
 * Latency-compensated answer time. The host's own measurement includes the
 * network round trip, which would punish players on slow connections, so we
 * trust the player's local reaction time — but only within the round trip
 * (plus a small tolerance) of what the host observed. That makes it fair on
 * laggy Wi-Fi without letting a tampered client claim an instant answer.
 */
export function effectiveAnswerTime({ hostElapsedMs, clientElapsedMs, rttMs, timeLimitMs }: AnswerTiming): number {
  const upper = Math.max(0, hostElapsedMs);
  const lower = Math.max(0, upper - Math.max(0, rttMs) - LATENCY_TOLERANCE_MS);
  const claimed = Number.isFinite(clientElapsedMs) ? clientElapsedMs : upper;
  return Math.round(clamp(clamp(claimed, lower, upper), 0, timeLimitMs));
}

/** Points for one answer, including the streak bonus for the new streak length. */
export function pointsForAnswer(correct: boolean, timeMs: number, timeLimitMs: number, newStreak: number): number {
  if (!correct) return 0;
  return scorePoints(timeMs, timeLimitMs) + streakBonus(newStreak);
}
