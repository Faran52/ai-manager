import {
  describe,
  expect,
  test,
} from 'vitest';

import { shellQuote } from './shellQuoteUtils';

describe('shellQuote', () => {
  test('wraps plain values in single quotes', () => {
    const abcShellQuote = shellQuote('abc');
    expect(abcShellQuote).toBe('\'abc\'');
  });

  test('escapes embedded single quotes the POSIX way', () => {
    const itSShellQuote = shellQuote("it's");
    expect(itSShellQuote).toBe('\'it\'\\\'\'s\'');
  });

  test('keeps shell metacharacters literal', () => {
    const aBShellQuote = shellQuote('a b;c | d');
    expect(aBShellQuote).toBe('\'a b;c | d\'');
  });
});
