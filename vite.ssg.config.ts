import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));

// SSG bundle: builds ssg/app.tsx into dist-ssg/main.js, which is then run with
// Node to render every route to static HTML via Hono's toSSG.
export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: ['styled-jsx/babel'],
      },
    }),
  ],
  resolve: {
    alias: [
      { find: /^~\//, replacement: `${path.join(root, 'src')}/` },
      { find: /^src\//, replacement: `${path.join(root, 'src')}/` },
    ],
  },
  build: {
    copyPublicDir: false,
    target: 'node20',
    outDir: 'dist-ssg',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'main.js',
      },
    },
  },
});
