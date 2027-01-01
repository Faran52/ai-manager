import { defineConfig } from '@playwright/test';

const inCI = process.env.CI != null;

// The built app in its real shell. One at a time: two windows would fight over the focus.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 60_000,
  workers: 1,
  fullyParallel: true,
  forbidOnly: inCI,
  reporter: inCI ? [['list'], ['github']] : 'list',
});
