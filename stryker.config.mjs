// A file goes to the first part matching it, so each part excludes every earlier one.
const PARTS = {
  'history': ['src/lib/services/history/**/*.{ts,tsx}'],
  'agents-session': ['src/lib/services/{agents,session}/**/*.{ts,tsx}'],
  'lib': ['src/lib/**/*.{ts,tsx}'],
  'viewer-partials': ['src/components/features/session-viewer/partials/**/*.{ts,tsx}'],
  'viewer': ['src/components/features/session-viewer/**/*.{ts,tsx}'],
  'sidebar': ['src/components/features/sidebar/**/*.{ts,tsx}'],
  'shell-data': ['src/components/features/{app-shell,app-header,history-data}/**/*.{ts,tsx}'],
  'settings-setup': ['src/components/features/{settings,agent-setup,analytics}/**/*.{ts,tsx}'],
  'rest': ['src/**/*.{ts,tsx}'],
};

const partNames = Object.keys(PARTS);
const part = process.env.STRYKER_PART ?? '';

if (part !== '' && !partNames.includes(part)) {
  throw new Error(`STRYKER_PART "${part}" is not one of ${partNames.join(', ')}.`);
}

const chosen = part === '' ? partNames : [part];
const mutated = chosen
  .flatMap((name) => {
    return PARTS[name];
  });
const earlier = partNames
  .slice(0, part === '' ? 0 : partNames.indexOf(part))
  .flatMap((name) => {
    return PARTS[name];
  })
  .map((glob) => {
    return `!${glob}`;
  });

const config = {
  packageManager: 'pnpm',
  testRunner: 'vitest',
  // pnpm's strict layout keeps the runner out of Stryker's own node_modules, so scanning misses it.
  plugins: ['@stryker-mutator/vitest-runner', './strykerStylex.mjs'],
  ignorers: ['stylex'],
  reporters: [
    'json',
    'clear-text',
    'progress',
  ],
  coverageAnalysis: 'perTest',
  ignorePatterns: [
    '.claude',
    'dist',
    'release',
    'coverage',
  ],
  mutate: [
    ...mutated,
    ...earlier,
    '!**/*.test.*',
    '!**/*.d.ts',
    '!src/**/index.ts',
    '!src/typings/**',
    '!src/windows/**',
    '!src/lib/services/history/utils/claudeRawUtils.ts',
    '!src/lib/services/history/types.ts',
    '!src/lib/apis/contracts.ts',
    '!src/lib/apis/messages.ts',
    '!src/styles/**',
  ],
  timeoutMS: 60_000,
};

export default config;
