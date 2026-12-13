import { useCallback, useEffect, useRef, useState } from 'react';
import { connectToHost, JoinError, type PlayerTransport } from '../net/index.ts';
import { parseHostMessage } from '../game/protocol.ts';
import { randomId } from '../lib/random.ts';
import type { PlayerView, Welcome } from '../game/types.ts';

export interface JoinDetails {
  pin: string;
  nickname: string;
  avatar: string;
}

export type PlayerState =
  | { stage: 'idle'; error: string | null }
  | { stage: 'joining'; details: JoinDetails }
  | {
      stage: 'playing';
      details: JoinDetails;
      welcome: Welcome;
      view: PlayerView | null;
      /** `performance.now()` deadline of the current countdown/question, if any. */
      deadline: number | null;
      reconnecting: boolean;
    }
  | { stage: 'lost'; details: JoinDetails; welcome: Welcome };

const SESSION_KEY = 'quizzo.player';
const RECONNECT_DELAYS_MS = [500, 1000, 2000, 4000, 6000];

interface StoredSession extends JoinDetails {
  sessionId: string;
}

function loadSession(): StoredSession | null {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return null;
    const r = raw as Record<string, unknown>;
    const { pin, nickname, avatar, sessionId } = r;
    if (typeof pin !== 'string' || typeof nickname !== 'string' || typeof avatar !== 'string' || typeof sessionId !== 'string') return null;
    return { pin, nickname, avatar, sessionId };
  } catch {
    return null;
  }
}

/** The previous game this tab was in, so a reload can rejoin automatically. */
export function savedPlayerSession(): JoinDetails | null {
  const session = loadSession();
  return session ? { pin: session.pin, nickname: session.nickname, avatar: session.avatar } : null;
}

/** Connects a player to a host and keeps the latest `PlayerView`, reconnecting if the link drops. */
export function usePlayerGame() {
  const [state, setState] = useState<PlayerState>({ stage: 'idle', error: null });
  const transportRef = useRef<PlayerTransport | null>(null);
  const sessionRef = useRef<StoredSession | null>(null);
  const questionClock = useRef<{ index: number; startedAt: number } | null>(null);
  const viewRef = useRef<PlayerView | null>(null);
  const leavingRef = useRef(false);
  const unmountedRef = useRef(false);
  const reconnectRef = useRef<(session: StoredSession) => Promise<void>>(async () => {});

  const handleData = useCallback((data: unknown) => {
    const message = parseHostMessage(data);
    if (!message) return;
    switch (message.type) {
      case 'ping':
        transportRef.current?.send({ type: 'pong', sentAt: message.sentAt });
        return;
      case 'rejected':
        leavingRef.current = true;
        transportRef.current?.close();
        transportRef.current = null;
        sessionStorage.removeItem(SESSION_KEY);
        setState({ stage: 'idle', error: message.error });
        return;
      case 'welcome': {
        const { type: _type, ...welcome } = message;
        const session = sessionRef.current;
        if (!session) return;
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, nickname: welcome.nickname }));
        setState((prev) => ({
          stage: 'playing',
          details: { pin: session.pin, nickname: welcome.nickname, avatar: welcome.avatar },
          welcome,
          view: prev.stage === 'playing' ? prev.view : null,
          deadline: prev.stage === 'playing' ? prev.deadline : null,
          reconnecting: false,
        }));
        return;
      }
      case 'view': {
        const view = message.view;
        const now = performance.now();
        let deadline: number | null = null;
        if (view.phase === 'question') {
          // Keep the clock from the first time we saw this question, so resends don't reset it.
          if (questionClock.current?.index !== view.index) {
            questionClock.current = { index: view.index, startedAt: now - (view.timeLimit * 1000 - view.remainingMs) };
          }
          deadline = questionClock.current.startedAt + view.timeLimit * 1000;
        } else if (view.phase === 'countdown') {
          deadline = now + view.remainingMs;
        }
        if (view.phase === 'ended') sessionStorage.removeItem(SESSION_KEY);
        viewRef.current = view;
        setState((prev) => (prev.stage === 'playing' ? { ...prev, view, deadline } : prev));
        return;
      }
    }
  }, []);

  const open = useCallback(
    async (session: StoredSession): Promise<void> => {
      const transport = await connectToHost(session.pin);
      if (unmountedRef.current || leavingRef.current) {
        transport.close();
        return;
      }
      transportRef.current = transport;
      transport.onMessage(handleData);
      transport.onClose(() => {
        if (transportRef.current !== transport) return;
        transportRef.current = null;
        if (!leavingRef.current && !unmountedRef.current) void reconnectRef.current(session);
      });
      transport.send({ type: 'join', nickname: session.nickname, avatar: session.avatar, sessionId: session.sessionId });
    },
    [handleData],
  );

  const reconnect = useCallback(
    async (session: StoredSession): Promise<void> => {
      const phase = viewRef.current?.phase;
      if (phase === 'ended' || phase === 'podium') return;
      setState((prev) => (prev.stage === 'playing' ? { ...prev, reconnecting: true } : prev));

      for (const delay of RECONNECT_DELAYS_MS) {
        await new Promise((r) => setTimeout(r, delay));
        if (unmountedRef.current || leavingRef.current) return;
        try {
          await open(session);
          return;
        } catch {
          // try again
        }
      }
      setState((prev) => (prev.stage === 'playing' ? { stage: 'lost', details: prev.details, welcome: prev.welcome } : prev));
    },
    [open],
  );
  reconnectRef.current = reconnect;

  const join = useCallback(
    async (details: JoinDetails): Promise<void> => {
      leavingRef.current = false;
      transportRef.current?.close();
      const previous = loadSession();
      const sessionId = previous && previous.pin === details.pin ? previous.sessionId : randomId();
      const session: StoredSession = { ...details, sessionId };
      sessionRef.current = session;
      questionClock.current = null;
      viewRef.current = null;
      setState({ stage: 'joining', details });
      try {
        await open(session);
      } catch (error) {
        if (unmountedRef.current) return;
        setState({ stage: 'idle', error: error instanceof JoinError || error instanceof Error ? error.message : 'Could not join the game.' });
      }
    },
    [open],
  );

  const answer = useCallback((answerIndex: number) => {
    const view = viewRef.current;
    if (view?.phase !== 'question' || view.answeredIndex !== null) return;
    const clock = questionClock.current;
    const elapsedMs = clock ? performance.now() - clock.startedAt : 0;
    transportRef.current?.send({ type: 'answer', questionIndex: view.index, answerIndex, elapsedMs });
    const updated: PlayerView = { ...view, answeredIndex: answerIndex };
    viewRef.current = updated;
    setState((prev) => (prev.stage === 'playing' ? { ...prev, view: updated } : prev));
  }, []);

  const leave = useCallback(() => {
    leavingRef.current = true;
    transportRef.current?.close();
    transportRef.current = null;
    sessionStorage.removeItem(SESSION_KEY);
    setState({ stage: 'idle', error: null });
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      transportRef.current?.close();
      transportRef.current = null;
    };
  }, []);

  return { state, join, answer, leave };
}
