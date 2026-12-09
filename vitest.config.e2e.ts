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
    // O banco de desenvolvimento fica no RDS: cada ida e volta custa ~100-300 ms.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
