import { readFileSync } from 'node:fs';

import { expect, test } from 'vitest';

import {
  accentStorageKey,
  fontSizeStorageKey,
  lookStorageKey,
  themeStorageKey,
} from './storageKeys';

// The boot script is served as written, so nothing but this ties its keys to the app's.
test.each([
  accentStorageKey,
  fontSizeStorageKey,
  lookStorageKey,
  themeStorageKey,
])('the boot script reads %s', (key) => {
  const script = readFileSync('public/boot.js', 'utf8');

  expect(script).toContain(`localStorage.getItem('${key}')`);
});
