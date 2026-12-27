import { expect, test } from 'vitest';

import {
  maxOf,
  minOf,
  toggleInArray,
} from './arrayUtils';

test('adds a value that is absent, to the end', () => {
  const aToggleInArray = toggleInArray(['a', 'b'], 'c');

  expect(aToggleInArray).toEqual([
    'a',
    'b',
    'c',
  ]);
});

test('removes a value that is present, leaving the rest in order', () => {
  const aToggleInArray = toggleInArray([
    'a',
    'b',
    'c',
  ], 'b');
  expect(aToggleInArray).toEqual(['a', 'c']);
});

test('leaves the original untouched', () => {
  const values = ['a'];

  toggleInArray(values, 'b');

  expect(values).toEqual(['a']);
});

test('maxOf picks the largest value and reads an empty list as zero', () => {
  const max = maxOf([
    { n: 3 },
    { n: 9 },
    { n: 4 },
  ], (item) => {
    return item.n;
  });
  expect(max).toBe(9);

  const secondMax = maxOf([], () => {
    return 1;
  });
  expect(secondMax).toBe(0);
});

test('minOf picks the smallest value and reads an empty list as zero', () => {
  const min = minOf([
    { n: 3 },
    { n: 9 },
    { n: 4 },
  ], (item) => {
    return item.n;
  });
  expect(min).toBe(3);

  const secondMin = minOf([], () => {
    return 1;
  });
  expect(secondMin).toBe(0);
});
