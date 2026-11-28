import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Three pages: the game, the cutting room (scrub any battle scene) and the sound desk (rule 9).
// Vitest runs the rule-id tests under tests/ only; e2e/ belongs to Playwright.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        cutting: resolve(__dirname, 'cutting-room.html'),
        sounds: resolve(__dirname, 'sounds.html'),
      },
    },
  },
  server: { port: Number(process.env.PORT) || 5173, strictPort: false },
  test: { include: ['tests/**/*.test.ts'] },
});
