import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev` proxies /api to the real PHP backend on :8080.
// `npm run dev:mock` (MOCK_API=1) answers /api from in-memory fixtures instead,
// so the UI can be built before the backend exists. The mock runs inside the
// Vite dev server (Node side), so it is never part of the production bundle.
const useMock = process.env.MOCK_API === '1';

async function mockPlugin(): Promise<Plugin> {
  const { mockApiMiddleware } = await import('./mock/server');
  return {
    name: 'mock-api',
    configureServer(server) {
      server.middlewares.use('/api', mockApiMiddleware);
    },
  };
}

export default defineConfig(async () => ({
  plugins: [react(), ...(useMock ? [await mockPlugin()] : [])],
  server: {
    port: 5173,
    proxy: useMock ? undefined : { '/api': 'http://localhost:8080' },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
}));
