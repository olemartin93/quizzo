import { connectLocal, createLocalHost } from './localTransport.ts';
import type { HostTransport, NetworkMode, PlayerTransport } from './types.ts';

export type { HostTransport, NetworkMode, PlayerTransport } from './types.ts';
export { JoinError } from './types.ts';

const MODE_KEY = 'quizzo.networkMode';

/**
 * `p2p` (default) connects devices over the internet with WebRTC.
 * `local` only links tabs of the same browser — add `?net=local` to the URL.
 */
export function getNetworkMode(): NetworkMode {
  const fromUrl = new URLSearchParams(window.location.search).get('net');
  if (fromUrl === 'local' || fromUrl === 'p2p') {
    sessionStorage.setItem(MODE_KEY, fromUrl);
    return fromUrl;
  }
  return sessionStorage.getItem(MODE_KEY) === 'local' ? 'local' : 'p2p';
}

export async function createHost(mode: NetworkMode = getNetworkMode()): Promise<HostTransport> {
  if (mode === 'local') return createLocalHost();
  const { createPeerHost } = await import('./peerTransport.ts');
  return createPeerHost();
}

export async function connectToHost(pin: string, mode: NetworkMode = getNetworkMode()): Promise<PlayerTransport> {
  if (mode === 'local') return connectLocal(pin);
  const { connectPeer } = await import('./peerTransport.ts');
  return connectPeer(pin);
}

/** Link players can open (or scan) to join with the PIN pre-filled. */
export function joinUrl(pin: string, mode: NetworkMode = getNetworkMode()): string {
  const url = new URL(window.location.href);
  url.search = mode === 'local' ? '?net=local' : '';
  url.hash = `#/play?pin=${pin}`;
  return url.toString();
}
