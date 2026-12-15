import type { DataConnection, Peer as PeerInstance } from 'peerjs';
import { Emitter, JoinError, type HostTransport, type PlayerTransport } from './types.ts';
import { peerIdForPin, peerOptions } from './peerConfig.ts';
import { randomPin } from '../lib/random.ts';

// WebRTC transport via PeerJS. The host registers a peer id derived from the
// game PIN; players dial that id. After the signalling handshake, messages
// travel directly browser-to-browser.

export const PEER_JOIN_TIMEOUT_MS = 15_000;
const MAX_PIN_ATTEMPTS = 5;

// Loaded lazily so the WebRTC library isn't part of the initial bundle.
async function loadPeer(): Promise<typeof PeerInstance> {
  const module = await import('peerjs');
  return module.Peer;
}

function errorType(error: unknown): string {
  return typeof error === 'object' && error !== null && 'type' in error ? String(error.type) : '';
}

function openHostPeer(Peer: typeof PeerInstance, pin: string): Promise<PeerInstance> {
  return new Promise((resolve, reject) => {
    const peer = new Peer(peerIdForPin(pin), peerOptions());
    const onError = (error: unknown) => {
      peer.destroy();
      reject(error);
    };
    peer.once('open', () => {
      peer.off('error', onError);
      resolve(peer);
    });
    peer.once('error', onError);
  });
}

export async function createPeerHost(): Promise<HostTransport> {
  const Peer = await loadPeer();

  let peer: PeerInstance | null = null;
  let pin = '';
  for (let attempt = 0; attempt < MAX_PIN_ATTEMPTS && !peer; attempt++) {
    pin = randomPin();
    try {
      peer = await openHostPeer(Peer, pin);
    } catch (error) {
      // PIN already in use on the signalling server → try another one.
      if (errorType(error) !== 'unavailable-id') throw new Error(describePeerError(error));
    }
  }
  if (!peer) throw new Error('Could not reserve a game PIN. Please try again.');
  const hostPeer = peer;

  const conns = new Map<string, DataConnection>();
  const connected = new Emitter<[string]>();
  const message = new Emitter<[string, unknown]>();
  const disconnected = new Emitter<[string]>();
  let destroyed = false;

  hostPeer.on('connection', (conn) => {
    const id = conn.connectionId;
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      conns.delete(id);
      disconnected.emit(id);
    };
    conn.on('open', () => {
      conns.set(id, conn);
      connected.emit(id);
    });
    conn.on('data', (data) => message.emit(id, data));
    conn.on('close', close);
    conn.on('error', close);
  });

  // Losing the signalling server keeps existing players connected, but new
  // players can't join until we re-register.
  hostPeer.on('disconnected', () => {
    if (!destroyed) setTimeout(() => !destroyed && hostPeer.reconnect(), 1000);
  });
  hostPeer.on('error', (error) => console.warn('[quizzo] peer error', errorType(error), error));

  return {
    pin,
    onConnect: (h) => connected.add(h),
    onMessage: (h) => message.add(h),
    onDisconnect: (h) => disconnected.add(h),
    send(connId, payload) {
      const conn = conns.get(connId);
      if (conn?.open) void conn.send(payload);
    },
    disconnect(connId) {
      const conn = conns.get(connId);
      conns.delete(connId);
      // Give the final message a moment to flush before closing.
      if (conn) setTimeout(() => conn.close(), 300);
    },
    destroy() {
      destroyed = true;
      connected.clear();
      message.clear();
      disconnected.clear();
      hostPeer.destroy();
    },
  };
}

export async function connectPeer(pin: string, timeoutMs = PEER_JOIN_TIMEOUT_MS): Promise<PlayerTransport> {
  const Peer = await loadPeer();

  return new Promise((resolve, reject) => {
    const peer = new Peer(peerOptions());
    const message = new Emitter<[unknown]>();
    const closed = new Emitter<[]>();
    let open = false;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      closed.emit();
      closed.clear();
      message.clear();
      peer.destroy();
    };
    const fail = (error: Error) => {
      clearTimeout(timeout);
      if (!open) {
        finish();
        reject(error);
      }
    };

    const timeout = setTimeout(
      () => fail(new JoinError("Couldn't reach the game. Check the PIN, or try another network.")),
      timeoutMs,
    );

    peer.on('error', (error) => {
      if (open) {
        // After we're connected only connection-level problems matter.
        if (errorType(error) === 'peer-unavailable') finish();
        return;
      }
      fail(new JoinError(errorType(error) === 'peer-unavailable' ? 'Game not found. Check the PIN!' : describePeerError(error)));
    });

    peer.once('open', () => {
      // Default "binary" serialization splits large messages (question images) into
      // chunks, which plain JSON mode doesn't.
      const conn = peer.connect(peerIdForPin(pin), { reliable: true });
      conn.on('open', () => {
        open = true;
        clearTimeout(timeout);
        resolve({
          send: (payload) => {
            if (conn.open) void conn.send(payload);
          },
          onMessage: (h) => message.add(h),
          onClose: (h) => closed.add(h),
          close: finish,
        });
      });
      conn.on('data', (data) => message.emit(data));
      conn.on('close', finish);
      conn.on('error', () => (open ? finish() : fail(new JoinError('Connection to the game failed.'))));
    });
  });
}

export function describePeerError(error: unknown): string {
  switch (errorType(error)) {
    case 'browser-incompatible':
      return 'This browser does not support live games (WebRTC). Try a recent Chrome, Firefox, Safari or Edge.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Could not reach the matchmaking server. Check your internet connection.';
    case 'ssl-unavailable':
      return 'The matchmaking server does not support secure connections.';
    case 'peer-unavailable':
      return 'Game not found. Check the PIN!';
    default:
      return error instanceof Error && error.message ? error.message : 'Something went wrong with the connection.';
  }
}
