import { Emitter, JoinError, type HostTransport, type PlayerTransport } from './types.ts';
import { randomId, randomPin } from '../lib/random.ts';
import type { ClientMessage, HostMessage } from '../game/types.ts';

// Same-device transport over BroadcastChannel: every tab of this browser can
// join. Handy for trying the game alone (one host tab + player tabs) and for
// tests — no network needed.

type Envelope =
  | { kind: 'connect'; from: string }
  | { kind: 'accept'; to: string }
  | { kind: 'toHost'; from: string; payload: ClientMessage }
  | { kind: 'toPlayer'; to: string; payload: HostMessage }
  | { kind: 'close'; from: string }
  | { kind: 'kick'; to: string }
  | { kind: 'hostClosed' };

export const LOCAL_JOIN_TIMEOUT_MS = 1500;

const channelName = (pin: string) => `quizzo-local-${pin}`;

export function createLocalHost(pin: string = randomPin()): Promise<HostTransport> {
  const channel = new BroadcastChannel(channelName(pin));
  const conns = new Set<string>();
  const connected = new Emitter<[string]>();
  const message = new Emitter<[string, unknown]>();
  const disconnected = new Emitter<[string]>();
  const post = (envelope: Envelope) => channel.postMessage(envelope);

  channel.onmessage = (event: MessageEvent<Envelope>) => {
    const data = event.data;
    if (data.kind === 'connect') {
      conns.add(data.from);
      post({ kind: 'accept', to: data.from });
      connected.emit(data.from);
    } else if (data.kind === 'toHost' && conns.has(data.from)) {
      message.emit(data.from, data.payload);
    } else if (data.kind === 'close' && conns.delete(data.from)) {
      disconnected.emit(data.from);
    }
  };

  const onPageHide = () => post({ kind: 'hostClosed' });
  window.addEventListener('pagehide', onPageHide);

  const transport: HostTransport = {
    pin,
    onConnect: (h) => connected.add(h),
    onMessage: (h) => message.add(h),
    onDisconnect: (h) => disconnected.add(h),
    send(connId, payload) {
      if (conns.has(connId)) post({ kind: 'toPlayer', to: connId, payload });
    },
    disconnect(connId) {
      if (conns.delete(connId)) post({ kind: 'kick', to: connId });
    },
    destroy() {
      post({ kind: 'hostClosed' });
      window.removeEventListener('pagehide', onPageHide);
      channel.close();
      conns.clear();
      connected.clear();
      message.clear();
      disconnected.clear();
    },
  };
  return Promise.resolve(transport);
}

export function connectLocal(pin: string, timeoutMs = LOCAL_JOIN_TIMEOUT_MS): Promise<PlayerTransport> {
  return new Promise((resolve, reject) => {
    const id = randomId();
    const channel = new BroadcastChannel(channelName(pin));
    const message = new Emitter<[unknown]>();
    const closed = new Emitter<[]>();
    let open = false;
    let done = false;

    const post = (envelope: Envelope) => channel.postMessage(envelope);
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener('pagehide', onPageHide);
      channel.close();
      closed.emit();
      closed.clear();
      message.clear();
    };
    const onPageHide = () => {
      if (open) post({ kind: 'close', from: id });
    };

    const timeout = setTimeout(() => {
      if (open) return;
      finish();
      reject(new JoinError('Game not found. Check the PIN!'));
    }, timeoutMs);

    channel.onmessage = (event: MessageEvent<Envelope>) => {
      const data = event.data;
      if (data.kind === 'accept' && data.to === id && !open) {
        open = true;
        clearTimeout(timeout);
        resolve({
          send: (payload) => {
            if (!done) post({ kind: 'toHost', from: id, payload });
          },
          onMessage: (h) => message.add(h),
          onClose: (h) => closed.add(h),
          close: () => {
            if (!done) post({ kind: 'close', from: id });
            finish();
          },
        });
      } else if (data.kind === 'toPlayer' && data.to === id) {
        message.emit(data.payload);
      } else if ((data.kind === 'kick' && data.to === id) || data.kind === 'hostClosed') {
        if (open) finish();
      }
    };

    window.addEventListener('pagehide', onPageHide);
    post({ kind: 'connect', from: id });
  });
}
