import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    // Use a proper Windows-safe absolute path. `.pathname` is wrong here:
    // on Windows it yields `/D:/…` (leading slash), which vite mis-resolves to
    // `/test/setup.tsx`. fileURLToPath() produces the real `D:\…` path, which
    // also survives the non-ASCII project dir (e.g. D:\املاک…~).
    setupFiles: [fileURLToPath(new URL('./test/setup.tsx', import.meta.url))],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/features/**/*.{ts,tsx}', 'src/hooks/use-permissions.ts'],
      exclude: [
        'src/features/**/types/**',
        'src/features/**/api/**',
        'src/features/**/hooks/**',
        'src/features/**/*Page.tsx',
        'src/features/**/*EmptyState.tsx',
        'src/features/**/*Filters.tsx',
        'src/features/**/*Badge.tsx',
        'src/features/**/*Header.tsx',
      ],
      reporter: ['text', 'json', 'html'],
    },
    css: false,
    // Silence animation/frame warnings in jsdom
    pool: 'forks',
  },
  // Vite denies serving files on Windows when the path contains `~` (it assumes
  // an 8.3 short name like PROGRA~1). This workspace lives in a folder ending
  // in `~` (workspace-…~), so every module would be refused with
  // "Failed to load url … Does the file exist?" — disable the strict fs check.
  server: {
    fs: {
      strict: false,
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
