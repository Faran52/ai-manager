import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import { alias } from './viteAlias';
import { styleX } from './viteStyleX';

const tempDir = tmpdir();
const emptyHome = mkdtempSync(join(tempDir, 'ai-manager-home-'));

process.once('exit', () => {
  rmSync(emptyHome, {
    recursive: true,
    force: true,
  });
});

export default defineConfig({
  resolve: { alias },
  // No compiler here: its memo cache leaves an uncovered branch in every component.
  plugins: [styleX, react()],
  define: { __BUILD_COMMIT__: JSON.stringify('') },
  test: {
    globals: true,
    // An empty home, so no result depends on which agents this machine has.
    env: { HOME: emptyHome },
    environment: 'happy-dom',
    setupFiles: ['./__mocks__/setupTests.ts'],
    /*
     * Node 25+ exposes a native `localStorage` that throws without
     * `--localstorage-file`, and happy-dom no longer replaces it, so every
     * storage-backed component test reads `undefined`. Turning the native one
     * off lets happy-dom's shim win. https://github.com/capricorn86/happy-dom/issues/1950
     * Unconditional: engines.node is >=26.8.1, past the version where it matters.
     */
    execArgv: ['--no-experimental-webstorage'],
    /*
     * A git worktree under `.claude` is a second checkout of this same repo, so
     * every one of its tests would be collected again alongside ours and run
     * against whatever that branch happens to hold.
     */
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '.claude/**',
    ],
    // Seven tests spawn a real child process; the slowest measured 2142ms of the
    // 5000ms default, which leaves a two-core runner no margin.
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx,mts,js,jsx,mjs}'],
      exclude: [
        '**/*.test.*',
        '**/*.d.ts',
        'src/**/index.ts',
        'src/typings/**',
        'src/windows/**',
        'src/lib/services/history/utils/claudeRawUtils.ts',
        'src/lib/services/history/types.ts',
        'src/lib/apis/contracts.ts',
        'src/lib/apis/messages.ts',
        '.claude/**',
      ],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});
