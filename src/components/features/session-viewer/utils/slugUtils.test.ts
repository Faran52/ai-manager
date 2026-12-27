import {
  describe,
  expect,
  test,
} from 'vitest';

import { slugOf } from './slugUtils';

describe('slugOf', () => {
  test('lowercases and dashes non-alphanumerics', () => {
    const slug = slugOf('Fix: the Login Bug!');
    expect(slug).toBe('fix-the-login-bug');
  });

  test('trims leading and trailing dashes', () => {
    const slug = slugOf('--hello world--');
    expect(slug).toBe('hello-world');
  });

  test('caps the slug at forty characters', () => {
    const long = 'a'.repeat(100);

    const slug = slugOf(long);
    expect(slug).toHaveLength(40);
  });

  test('never leaves a trailing dash after truncation', () => {
    const slug = slugOf('word '.repeat(9));
    expect(slug).toBe('word-word-word-word-word-word-word-word');
    const repeat = 'word '.repeat(9);
    const endsWith = slugOf(repeat).endsWith('-');
    expect(endsWith).toBe(false);
  });

  test('falls back to "session" when nothing survives', () => {
    const slug = slugOf('???');
    expect(slug).toBe('session');
    const secondSlug = slugOf('');
    expect(secondSlug).toBe('session');
  });
});
