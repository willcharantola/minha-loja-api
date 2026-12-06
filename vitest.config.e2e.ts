import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Carrega o .env (DATABASE_URL etc.) antes dos testes.
    setupFiles: ['dotenv/config'],
    fileParallelism: false,
  },
});
