import {
  describe,
  expect,
  test,
} from 'vitest';

import { initialsOf } from './initialsUtils';

describe('initialsOf', () => {
  test('takes the capitals when a name carries two or more', () => {
    const initials = initialsOf('Claude Code');
    expect(initials).toBe('CC');
    const openCodeInitials = initialsOf('OpenCode');
    expect(openCodeInitials).toBe('OC');
  });

  test('falls back to the first two letters when there is only one capital', () => {
    const initials = initialsOf('Kimi');
    expect(initials).toBe('Ki');
  });

  test('takes the first two letters of a folder name that has no capitals', () => {
    const initials = initialsOf('ai-chat-manager');
    expect(initials).toBe('ai');
  });
});
