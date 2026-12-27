import {
  describe,
  expect,
  test,
} from 'vitest';

import { cn } from './cnUtils';

describe('cn', () => {
  test('joins truthy classes and drops falsy ones', () => {
    const conditional: string | undefined = undefined;

    const aCn = cn('a', conditional, null, 'c');
    expect(aCn).toBe('a c');
  });

  test('lets later tailwind classes win conflicts', () => {
    const pxCn = cn('px-2', 'px-4');
    expect(pxCn).toBe('px-4');
  });

  test('keeps a type-ramp font size beside a text colour', () => {
    const textUiCn = cn('text-ui', 'text-dim');
    expect(textUiCn).toBe('text-ui text-dim');
  });

  test('still lets a later type-ramp size win over an earlier one', () => {
    const textUiCn = cn('text-ui', 'text-body');
    expect(textUiCn).toBe('text-body');
  });
});
