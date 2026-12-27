import {
  describe,
  expect,
  test,
} from 'vitest';

import { LruCache } from './lruCacheUtils';

describe('LruCache', () => {
  test('rejects non-positive capacity', () => {
    expect(() => {
      return new LruCache(0);
    }).toThrow('at least 1');
  });

  test('evicts the least recently used entry when over capacity', () => {
    const cache = new LruCache<number>(2);

    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);

    const present = cache.has('a');
    expect(present).toBe(false);
    const found = cache.get('b');
    expect(found).toBe(2);
    const cFound = cache.get('c');
    expect(cFound).toBe(3);
    expect(cache.size).toBe(2);
  });

  test('get refreshes recency', () => {
    const cache = new LruCache<number>(2);

    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a');
    cache.set('c', 3);

    const present = cache.has('a');
    expect(present).toBe(true);
    const bPresent = cache.has('b');
    expect(bPresent).toBe(false);
  });

  test('overwriting an existing key keeps it resident', () => {
    const cache = new LruCache<number>(2);

    for (const [key, value] of new Map([['first', 1], ['second', 2]])) {
      cache.set(key, value);
    }

    cache.set('first', 9);

    expect(cache.size).toBe(2);
    const found = cache.get('first');
    expect(found).toBe(9);
    const secondFound = cache.get('second');
    expect(secondFound).toBe(2);
  });
});

describe('LruCache edge cases', () => {
  test('get on a missing key returns undefined without side effects', () => {
    const cache = new LruCache<number>(2);

    cache.set('a', 1);

    const found = cache.get('missing');
    expect(found).toBeUndefined();
    expect(cache.size).toBe(1);
  });
});

describe('LruCache weighed by value', () => {
  const weigh = (value: number): number => {
    return value;
  };

  test('evicts until the incoming weight fits', () => {
    const cache = new LruCache<number>(10, weigh);

    cache.set('a', 4);
    cache.set('b', 4);
    cache.set('c', 4);

    const present = cache.has('a');
    expect(present).toBe(false);
    const found = cache.get('b');
    expect(found).toBe(4);
    const cFound = cache.get('c');
    expect(cFound).toBe(4);
  });

  test('releases the weight of a key it replaces', () => {
    const cache = new LruCache<number>(10, weigh);

    const items = [9, 1];

    for (const weight of items) {
      cache.set('a', weight);
    }

    cache.set('b', 9);

    const found = cache.get('a');
    expect(found).toBe(1);
    const bFound = cache.get('b');
    expect(bFound).toBe(9);
  });

  test('admits a value heavier than the whole cache, alone', () => {
    const cache = new LruCache<number>(10, weigh);

    cache.set('small', 2);
    cache.set('huge', 50);

    const present = cache.has('small');
    expect(present).toBe(false);
    const found = cache.get('huge');
    expect(found).toBe(50);
    expect(cache.size).toBe(1);
  });
});
