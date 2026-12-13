// Local PeerJS signalling server for end-to-end tests (production uses the
// public PeerJS cloud server, or whatever VITE_PEER_HOST points to).
import { PeerServer } from 'peer';

const port = Number(process.env['PEER_PORT'] ?? 9000);
PeerServer({ port, host: process.env['PEER_HOST'] ?? '127.0.0.1', path: '/' }, () => {
  console.log(`PeerJS server listening on :${port}`);
});
