import {
  describe,
  expect,
  test,
} from 'vitest';

import { toErrorMessage } from './errorUtils';

describe('toErrorMessage', () => {
  test('uses Error messages directly', () => {
    const errorMessage = toErrorMessage(new Error('boom'));
    expect(errorMessage).toBe('boom');
  });

  test('accepts thrown strings and falls back for anything else', () => {
    const errorMessage = toErrorMessage('plain');
    expect(errorMessage).toBe('plain');
    const secondErrorMessage = toErrorMessage(42);
    expect(secondErrorMessage).toBe('Something went wrong');
  });
});
