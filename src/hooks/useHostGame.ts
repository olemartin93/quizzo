import { useEffect, useState } from 'react';
import { GameHost } from '../game/engine.ts';
import { createHost, getNetworkMode, type NetworkMode } from '../net/index.ts';
import type { QuizDraft } from '../game/types.ts';

export type HostConnection =
  | { status: 'connecting' }
  | { status: 'error'; error: string }
  | { status: 'ready'; pin: string; mode: NetworkMode; game: GameHost };

/** Opens a game room for `quiz` and runs the game engine for as long as the component is mounted. */
export function useHostGame(quiz: QuizDraft | null, attempt = 0): HostConnection {
  const [connection, setConnection] = useState<HostConnection>({ status: 'connecting' });

  useEffect(() => {
    if (!quiz) return;
    let cancelled = false;
    let cleanup: (() => void) | null = null;
    const mode = getNetworkMode();
    setConnection({ status: 'connecting' });

    createHost(mode)
      .then((transport) => {
        if (cancelled) {
          transport.destroy();
          return;
        }
        const game = new GameHost(quiz, {
          send: (connId, message) => transport.send(connId, message),
          disconnect: (connId) => transport.disconnect(connId),
        });
        transport.onMessage((connId, data) => game.handleMessage(connId, data));
        transport.onDisconnect((connId) => game.handleDisconnect(connId));
        cleanup = () => {
          game.end('The host closed the game.');
          game.dispose();
          // Let the final "game ended" messages flush before hanging up.
          setTimeout(() => transport.destroy(), 250);
        };
        setConnection({ status: 'ready', pin: transport.pin, mode, game });
      })
      .catch((error: unknown) => {
        if (!cancelled) setConnection({ status: 'error', error: error instanceof Error ? error.message : String(error) });
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [quiz, attempt]);

  return connection;
}
