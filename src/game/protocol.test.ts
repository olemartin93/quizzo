import { cleanNickname, parseClientMessage, parseHostMessage } from './protocol.ts';

describe('parseClientMessage', () => {
  it('parses valid messages', () => {
    expect(parseClientMessage({ type: 'join', nickname: 'Ada', avatar: '🦊', sessionId: 's1' })).toEqual({
      type: 'join',
      nickname: 'Ada',
      avatar: '🦊',
      sessionId: 's1',
    });
    expect(parseClientMessage({ type: 'answer', questionIndex: 0, answerIndex: 2, elapsedMs: 1234 })).toEqual({
      type: 'answer',
      questionIndex: 0,
      answerIndex: 2,
      elapsedMs: 1234,
    });
    expect(parseClientMessage({ type: 'pong', sentAt: 5 })).toEqual({ type: 'pong', sentAt: 5 });
  });

  it.each([
    null,
    'join',
    [],
    { type: 'nope' },
    { type: 'join', nickname: 1, avatar: '🦊', sessionId: 's' },
    { type: 'join', nickname: 'x', avatar: '🦊', sessionId: '' },
    { type: 'join', nickname: 'x', avatar: 'x'.repeat(50), sessionId: 's' },
    { type: 'answer', questionIndex: -1, answerIndex: 0, elapsedMs: 0 },
    { type: 'answer', questionIndex: 0, answerIndex: 1.5, elapsedMs: 0 },
    { type: 'answer', questionIndex: 0, answerIndex: 0, elapsedMs: 'fast' },
    { type: 'pong', sentAt: Infinity },
  ])('rejects %j', (raw) => {
    expect(parseClientMessage(raw)).toBeNull();
  });
});

describe('parseHostMessage', () => {
  it('accepts known envelopes', () => {
    expect(parseHostMessage({ type: 'ping', sentAt: 1 })).toEqual({ type: 'ping', sentAt: 1 });
    expect(parseHostMessage({ type: 'rejected', error: 'no' })).toEqual({ type: 'rejected', error: 'no' });
    expect(parseHostMessage({ type: 'view', view: { phase: 'ended', reason: 'bye' } })).toEqual({
      type: 'view',
      view: { phase: 'ended', reason: 'bye' },
    });
  });

  it('rejects unknown shapes', () => {
    expect(parseHostMessage({ type: 'view', view: { phase: 'hacked' } })).toBeNull();
    expect(parseHostMessage({ type: 'welcome' })).toBeNull();
    expect(parseHostMessage(42)).toBeNull();
  });
});

describe('cleanNickname', () => {
  it('trims, collapses spaces and caps length', () => {
    expect(cleanNickname('  Quiz   Wizard  ')).toBe('Quiz Wizard');
    expect(cleanNickname('x'.repeat(40))).toHaveLength(20);
    expect(cleanNickname('   ')).toBe('');
  });
});
