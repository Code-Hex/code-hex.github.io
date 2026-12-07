import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));

// Client bundle: hydrates the statically generated pages.
// Emits out/assets/client.js and out/assets/style.css with fixed names so the
// SSG shell can reference them.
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
    outDir: 'out/assets',
    emptyOutDir: false,
    rollupOptions: {
      input: path.join(root, 'src/client.tsx'),
      output: {
        entryFileNames: 'client.js',
        assetFileNames: (info) =>
          info.name && info.name.endsWith('.css')
            ? 'style.css'
            : 'assets/[name][extname]',
      },
    },
  },
});
