import { expect, test } from 'vitest';

import { versionIn } from './pluginTableUtils';

test('shortens a commit id standing in for a version and blanks an unknown one', () => {
  const unknownVersionIn = versionIn('unknown');
  expect(unknownVersionIn).toBe('');
  const secondVersionIn = versionIn('0123456789abcdef');
  expect(secondVersionIn).toBe('0123456');
  const thirdVersionIn = versionIn('2.1.0');
  expect(thirdVersionIn).toBe('2.1.0');
});
