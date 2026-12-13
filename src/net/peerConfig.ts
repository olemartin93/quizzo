import type { PeerOptions } from 'peerjs';

type PeerConfig = Partial<PeerOptions>;

// PeerJS only needs a signalling ("matchmaking") server to introduce the host
// and players; game data then flows directly between browsers over WebRTC.
// By default this uses the free public PeerJS cloud server. To self-host, run
// `npx peer --port 9000` somewhere and set the VITE_PEER_* variables at build time.

const env = import.meta.env;

function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  // Optional TURN relay for strict networks (schools, offices) that block direct connections.
  const turnUrl = env['VITE_TURN_URL'];
  if (turnUrl) {
    servers.push({
      urls: turnUrl.split(',').map((u) => u.trim()),
      username: env['VITE_TURN_USERNAME'] ?? '',
      credential: env['VITE_TURN_CREDENTIAL'] ?? '',
    });
  }
  return servers;
}

export function peerOptions(): PeerConfig {
  const options: PeerConfig = { config: { iceServers: iceServers() } };
  const host = env['VITE_PEER_HOST'];
  if (host) {
    options.host = host;
    options.port = Number(env['VITE_PEER_PORT'] || 443);
    options.path = env['VITE_PEER_PATH'] || '/';
    options.secure = (env['VITE_PEER_SECURE'] ?? 'true') !== 'false';
  }
  return options;
}

/** Namespaced so our 6-digit PINs don't collide with other apps on the shared server. */
export const PEER_ID_PREFIX = 'quizzo-v2-game-';
export const peerIdForPin = (pin: string) => `${PEER_ID_PREFIX}${pin}`;
