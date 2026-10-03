import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  worker: {
    format: 'es',
  },
  test: {
    environment: 'jsdom',
  },
} as never);
