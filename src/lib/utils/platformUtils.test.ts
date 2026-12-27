import {
  afterEach,
  describe,
  expect,
  test,
} from 'vitest';

import { browserPlatform, isApplePlatform } from './platformUtils';

const original = navigator.platform;

const pretend = (value: string): void => {
  Object.defineProperty(navigator, 'platform', {
    value,
    configurable: true,
  });
};

afterEach(() => {
  pretend(original);
});

describe('browserPlatform', () => {
  test('names the three desktops, and treats anything else as linux', () => {
    pretend('MacIntel');
    const secondBrowserPlatform = browserPlatform();
    expect(secondBrowserPlatform).toBe('mac');
    const applePlatform = isApplePlatform();
    expect(applePlatform).toBe(true);

    pretend('Win32');
    const thirdBrowserPlatform = browserPlatform();
    expect(thirdBrowserPlatform).toBe('windows');
    const secondApplePlatform = isApplePlatform();
    expect(secondApplePlatform).toBe(false);

    pretend('Linux x86_64');
    const fourthBrowserPlatform = browserPlatform();
    expect(fourthBrowserPlatform).toBe('linux');

    pretend('');
    const fifthBrowserPlatform = browserPlatform();
    expect(fifthBrowserPlatform).toBe('linux');
  });
});
