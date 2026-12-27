import { expect, test } from 'vitest';

import { versionIn } from './pluginTableUtils';

test('shortens a commit id standing in for a version and blanks an unknown one', () => {
  expect(versionIn('unknown')).toBe('');
  expect(versionIn('0123456789abcdef')).toBe('0123456');
  expect(versionIn('2.1.0')).toBe('2.1.0');
});
