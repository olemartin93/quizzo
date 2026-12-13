import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const PEER_PORT = 9000;

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'off',
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: [
            // Allow audio without a gesture and expose real local ICE candidates for loopback WebRTC.
            '--autoplay-policy=no-user-gesture-required',
            '--disable-features=WebRtcHideLocalIpsWithMdns',
          ],
        },
      },
    },
  ],
  webServer: [
    {
      command: `node e2e/peer-server.ts`,
      port: PEER_PORT,
      env: { PEER_PORT: String(PEER_PORT) },
      reuseExistingServer: !process.env['CI'],
    },
    {
      command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
      port: PORT,
      env: {
        VITE_PEER_HOST: '127.0.0.1',
        VITE_PEER_PORT: String(PEER_PORT),
        VITE_PEER_PATH: '/',
        VITE_PEER_SECURE: 'false',
      },
      reuseExistingServer: !process.env['CI'],
    },
  ],
});
