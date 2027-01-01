import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: { target: 'es2022' },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    // Snugban runs each task in a git worktree under .worktrees/; never crawl into those copies.
    exclude: ['node_modules/**', 'dist/**', '.worktrees/**'],
  },
});
