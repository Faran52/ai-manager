import {
  describe,
  expect,
  test,
} from 'vitest';

import { type AsyncSnapshot, runLoad } from './asyncResourceUtils';

import type { SetStateAction } from 'react';

interface StateSpy {
  (action: SetStateAction<AsyncSnapshot<number>>): void;
  readonly calls: readonly (readonly [SetStateAction<AsyncSnapshot<number>>])[];
}

const makeStateSpy = (): StateSpy => {
  const calls: [SetStateAction<AsyncSnapshot<number>>][] = [];

  const spy = (action: SetStateAction<AsyncSnapshot<number>>): void => {
    calls.push([action]);
  };

  return Object.assign(spy, { calls });
};

describe('runLoad', () => {
  test('stores resolved data', async () => {
    const setState = makeStateSpy();

    await runLoad((): Promise<number> => {
      return Promise.resolve(5);
    }, setState);

    const item = setState.calls.at(0);

    expect(item).toEqual([{
      status: 'ready',
      data: 5,
    }]);
  });

  test('stores the message of a rejection', async () => {
    const setState = makeStateSpy();

    const loader = (): Promise<number> => {
      const error = new Error('bad');
      return Promise.reject(error);
    };

    await runLoad(loader, setState);

    const item = setState.calls.at(0);

    expect(item).toEqual([{
      status: 'error',
      error: 'bad',
    }]);
  });
});
