import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { openAbout, openSettings } from './appWindowUtils';

afterEach(() => {
  Reflect.deleteProperty(window, 'bindings');
  vi.restoreAllMocks();
});

test('asks the desktop shell for its own windows', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const bindings = {
    openAbout: vi.fn(() => {
      return Promise.resolve();
    }),
    openSettings: vi.fn(() => {
      return Promise.resolve();
    }),
  };

  Object.defineProperty(window, 'bindings', {
    configurable: true,
    value: bindings,
  });

  openAbout();
  openSettings();

  expect(bindings.openAbout).toHaveBeenCalledTimes(1);
  expect(bindings.openSettings).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
});

test('opens the same pages as popups in a browser', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);

  openAbout();
  openSettings();

  const mapped = open.mock.calls
    .map(([url, target]) => {
      const pair = [url, target];
      return pair;
    });

  expect(mapped).toEqual([
    ['/about', 'ai-manager-about'],
    ['/settings', 'ai-manager-settings'],
  ]);
});
