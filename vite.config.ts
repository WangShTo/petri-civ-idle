import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
    watch: {
      ignored: ['**/*.tmp', '**/*.tmpdir/**', '**/.dsh/**'],
    },
  },
  build: {
    target: 'es2020',
  },
});
