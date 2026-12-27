import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react';
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { appMenuEvent } from '@config/appCommands';

import { useNativeMenu } from './useNativeMenu';

const noop = (): void => {
  return undefined;
};

const stubBindings = (platform: string): ReturnType<typeof vi.fn> => {
  const setApplicationMenu = vi.fn(() => {
    return Promise.resolve(undefined);
  });

  Object.defineProperty(window, 'bindings', {
    configurable: true,
    value: {
      desktopPlatform: () => {
        return Promise.resolve(platform);
      },
      setApplicationMenu,
    },
  });

  return setApplicationMenu;
};

afterEach(() => {
  Reflect.deleteProperty(window, 'bindings');
});

test('leaves a browser alone, where there is no window to hand a menu to', () => {
  expect(() => {
    renderHook(() => {
      useNativeMenu(noop);
    });
  }).not.toThrow();
});

test('hands the menu over on a platform that draws a global bar', async () => {
  const setApplicationMenu = stubBindings('darwin');

  renderHook(() => {
    useNativeMenu(noop);
  });

  await waitFor(() => {
    expect(setApplicationMenu).toHaveBeenCalledTimes(1);
  });
});

test('leaves Windows its own titlebar controls', async () => {
  const setApplicationMenu = stubBindings('windows');

  renderHook(() => {
    useNativeMenu(noop);
  });

  await waitFor(() => {
    expect(setApplicationMenu).not.toHaveBeenCalled();
  });
});

test('runs a command the window reports, and ignores one it does not know', () => {
  const run = vi.fn();

  renderHook(() => {
    useNativeMenu(run);
  });

  act(() => {
    window.dispatchEvent(new CustomEvent(appMenuEvent, { detail: 'settings' }));
    window.dispatchEvent(new CustomEvent(appMenuEvent, { detail: 'nonsense' }));
  });

  expect(run.mock.calls).toEqual([['settings']]);
});
