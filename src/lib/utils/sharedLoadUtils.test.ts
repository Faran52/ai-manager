import {
  expect,
  test,
  vi,
} from 'vitest';

import { createSharedLoad } from './sharedLoadUtils';

test('answers two requests at once from one load, then loads afresh', async () => {
  const share = createSharedLoad<string>();
  const load = vi.fn(() => {
    return Promise.resolve('read');
  });

  const both = await Promise.all([share('a', load), share('a', load)]);

  expect(both).toEqual(['read', 'read']);
  expect(load).toHaveBeenCalledTimes(1);

  await share('a', load);

  expect(load).toHaveBeenCalledTimes(2);
});

test('forgets a load that failed', async () => {
  const share = createSharedLoad<string>();
  const failed = share('a', () => {
    const cause = new Error('unreadable');
    return Promise.reject(cause);
  });

  await expect(failed).rejects.toThrow('unreadable');

  const again = await share('a', () => {
    return Promise.resolve('read');
  });

  expect(again).toBe('read');
});
