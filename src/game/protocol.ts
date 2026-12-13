import type { ClientMessage, HostMessage, PlayerView } from './types.ts';

// Everything that arrives over the network is untrusted, so both sides parse
// incoming messages instead of casting them.

const MAX_NICKNAME_LENGTH = 20;
const MAX_AVATAR_LENGTH = 16;
const MAX_SESSION_ID_LENGTH = 64;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isIndex = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (!isRecord(raw)) return null;
  switch (raw['type']) {
    case 'join': {
      const { nickname, avatar, sessionId } = raw;
      if (typeof nickname !== 'string' || typeof avatar !== 'string' || typeof sessionId !== 'string') return null;
      if (nickname.length > 100 || avatar.length > MAX_AVATAR_LENGTH) return null;
      if (!sessionId || sessionId.length > MAX_SESSION_ID_LENGTH) return null;
      return { type: 'join', nickname, avatar, sessionId };
    }
    case 'answer': {
      const { questionIndex, answerIndex, elapsedMs } = raw;
      if (!isIndex(questionIndex) || !isIndex(answerIndex) || !isFiniteNumber(elapsedMs)) return null;
      return { type: 'answer', questionIndex, answerIndex, elapsedMs };
    }
    case 'pong': {
      const { sentAt } = raw;
      if (!isFiniteNumber(sentAt)) return null;
      return { type: 'pong', sentAt };
    }
    default:
      return null;
  }
}

const PHASES = new Set<PlayerView['phase']>(['lobby', 'countdown', 'question', 'result', 'leaderboard', 'podium', 'ended']);

/**
 * Light structural check for host → player messages. The host is the game
 * authority the player chose to join, so we only verify the envelope shape.
 */
export function parseHostMessage(raw: unknown): HostMessage | null {
  if (!isRecord(raw)) return null;
  switch (raw['type']) {
    case 'welcome':
      return typeof raw['playerId'] === 'string' && typeof raw['nickname'] === 'string'
        ? (raw as unknown as HostMessage)
        : null;
    case 'rejected':
      return typeof raw['error'] === 'string' ? { type: 'rejected', error: raw['error'] } : null;
    case 'view': {
      const view = raw['view'];
      return isRecord(view) && PHASES.has(view['phase'] as PlayerView['phase'])
        ? { type: 'view', view: view as unknown as PlayerView }
        : null;
    }
    case 'ping':
      return isFiniteNumber(raw['sentAt']) ? { type: 'ping', sentAt: raw['sentAt'] } : null;
    default:
      return null;
  }
}

/** Trims, collapses whitespace and caps a nickname. Returns '' if nothing is left. */
export function cleanNickname(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NICKNAME_LENGTH);
}

export { MAX_NICKNAME_LENGTH };
