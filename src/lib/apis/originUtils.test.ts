import { expect, test } from 'vitest';

import { isForeignOrigin } from './originUtils';

const SELF = 'http://localhost:4321';

test('accepts a request the app made of itself', () => {
  const foreignOrigin = isForeignOrigin(SELF, SELF);
  expect(foreignOrigin).toBe(false);
});

test('accepts a request that carries no origin at all', () => {
  const foreignOrigin = isForeignOrigin(null, SELF);
  expect(foreignOrigin).toBe(false);
});

test('rejects another site reaching the loopback port', () => {
  const foreignOrigin = isForeignOrigin('http://evil.example', SELF);
  expect(foreignOrigin).toBe(true);
});

test('rejects a look-alike origin on another port', () => {
  const foreignOrigin = isForeignOrigin('http://localhost:9999', SELF);
  expect(foreignOrigin).toBe(true);
});
