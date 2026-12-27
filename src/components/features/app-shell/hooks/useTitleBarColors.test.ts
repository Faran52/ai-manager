import { renderHook } from '@testing-library/react';
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { useTitleBarColors } from './useTitleBarColors';

const root = document.documentElement;

afterEach(() => {
  Reflect.deleteProperty(window, 'bindings');
  root.removeAttribute('style');
});

test('repaints the window buttons when the theme turns', () => {
  const setTitleBarColors = vi.fn(() => {
    return Promise.resolve();
  });

  Object.defineProperty(window, 'bindings', {
    configurable: true,
    value: { setTitleBarColors },
  });

  root.style.setProperty('--chrome', '#f3f1ee');
  root.style.setProperty('--foreground', '#1a1c20');

  const { rerender } = renderHook((isDark: boolean) => {
    useTitleBarColors(isDark);
  }, { initialProps: false });

  root.style.setProperty('--chrome', '#13171c');
  root.style.setProperty('--foreground', '#e9edf2');
  rerender(true);

  expect(setTitleBarColors.mock.calls).toEqual([
    [{
      color: '#f3f1ee',
      symbolColor: '#1a1c20',
    }],
    [{
      color: '#13171c',
      symbolColor: '#e9edf2',
    }],
  ]);
});
