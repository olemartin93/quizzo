import type { ClientMessage, HostMessage } from '../game/types.ts';

/** The host side of a game: accepts player connections for one PIN. */
export interface HostTransport {
  readonly pin: string;
  onConnect(handler: (connId: string) => void): void;
  onMessage(handler: (connId: string, data: unknown) => void): void;
  onDisconnect(handler: (connId: string) => void): void;
  send(connId: string, message: HostMessage): void;
  disconnect(connId: string): void;
  destroy(): void;
}

/** A player's connection to the host. */
export interface PlayerTransport {
  send(message: ClientMessage): void;
  onMessage(handler: (data: unknown) => void): void;
  onClose(handler: () => void): void;
  close(): void;
}

export type NetworkMode = 'p2p' | 'local';

export class JoinError extends Error {
  override name = 'JoinError';
}

/** Tiny typed event list used by the transports. */
export class Emitter<Args extends unknown[]> {
  private readonly handlers = new Set<(...args: Args) => void>();

  add(handler: (...args: Args) => void): void {
    this.handlers.add(handler);
  }

  emit(...args: Args): void {
    for (const handler of this.handlers) handler(...args);
  }

  clear(): void {
    this.handlers.clear();
  }
}
