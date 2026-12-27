import {
  describe,
  expect,
  it,
} from 'vitest';

import { uniqueKeys } from './reactKeyUtils';

describe('uniqueKeys', () => {
  it('returns bare identities for distinct items', () => {
    const aUniqueKeys = uniqueKeys(['a', 'b'], (value) => {
      return value;
    });
    expect(aUniqueKeys).toEqual(['a', 'b']);
  });

  it('suffixes repeats of the same identity', () => {
    const aUniqueKeys = uniqueKeys([
      'a',
      'a',
      'a',
    ], (value) => {
      return value;
    });

    expect(aUniqueKeys).toEqual([
      'a',
      'a-1',
      'a-2',
    ]);
  });

  it('continues counting after interleaved identities', () => {
    const aUniqueKeys = uniqueKeys([
      'a',
      'b',
      'a',
    ], (value) => {
      return value;
    });

    expect(aUniqueKeys).toEqual([
      'a',
      'b',
      'a-1',
    ]);
  });

  it('derives keys through the identity projection', () => {
    const xUniqueKeys = uniqueKeys([
      {
        id: 'x',
        size: 1,
      },
      {
        id: 'x',
        size: 2,
      },
    ], (item) => {
      return `${item.id}:${String(item.size)}`;
    });
    expect(xUniqueKeys).toEqual(['x:1', 'x:2']);
  });

  it('handles empty lists', () => {
    const secondUniqueKeys = uniqueKeys([], () => {
      return 'x';
    });
    expect(secondUniqueKeys).toEqual([]);
  });
});
