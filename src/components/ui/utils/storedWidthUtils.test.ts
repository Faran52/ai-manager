import {
  afterEach,
  expect,
  test,
} from 'vitest';

import { storedWidth } from './storedWidthUtils';

const RANGE = {
  min: 200,
  max: 400,
  fallback: 300,
};

afterEach(() => {
  localStorage.clear();
});

test('reads a stored width, clamps it to the range and falls back when it is unusable', () => {
  localStorage.setItem('w', '250');
  const wStoredWidth = storedWidth('w', RANGE);
  expect(wStoredWidth).toBe(250);

  localStorage.setItem('w', '9999');
  const secondStoredWidth = storedWidth('w', RANGE);
  expect(secondStoredWidth).toBe(400);

  localStorage.setItem('w', '10');
  const thirdStoredWidth = storedWidth('w', RANGE);
  expect(thirdStoredWidth).toBe(300);

  localStorage.setItem('w', 'garbage');
  const fourthStoredWidth = storedWidth('w', RANGE);
  expect(fourthStoredWidth).toBe(300);

  const missingStoredWidth = storedWidth('missing', RANGE);
  expect(missingStoredWidth).toBe(300);
});
