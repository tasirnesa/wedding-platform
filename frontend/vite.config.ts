import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // The API runs on another port in development. Forwarding /api (the calls) and /media
    // (saved photos) keeps the web app same-origin, so no CORS setup is needed.
    proxy: {
      '/api': 'http://localhost:3000',
      '/media': 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    // The dashboard suites render a large prototype in jsdom; under load a single heavy
    // interaction can exceed the default, so give every test a steadier ceiling.
    testTimeout: 20000,
  },
});
