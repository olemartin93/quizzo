/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// `base: './'` makes the build work from any sub-path, e.g.
// https://<user>.github.io/<repo>/ on GitHub Pages. Routing uses the URL hash,
// so no server-side rewrites are needed.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: { host: true },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
