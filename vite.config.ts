import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { rename } from 'node:fs/promises';
import { resolve } from 'node:path';

// Emits one self-contained dist/stuck-candidates.html that works from file://.
export default defineConfig({
  base: './',
  // Everything is inlined, so the module-preload polyfill (which uses fetch) is never needed.
  build: { modulePreload: { polyfill: false } },
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
    {
      name: 'rename-output',
      apply: 'build',
      async closeBundle() {
        const dist = resolve(__dirname, 'dist');
        await rename(resolve(dist, 'index.html'), resolve(dist, 'stuck-candidates.html'));
      },
    },
  ],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
