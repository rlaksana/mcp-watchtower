import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'tests/',
      ],
    },
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@/types': resolve(__dirname, 'src/types'),
      '@/server': resolve(__dirname, 'src/server'),
      '@/transport': resolve(__dirname, 'src/transport'),
      '@/tools': resolve(__dirname, 'src/tools'),
      '@/adapters': resolve(__dirname, 'src/adapters'),
    },
  },
  // Disable Rollup to avoid dependency issues on Windows
  build: {
    rollupOptions: {
      external: [],
    },
  },
});