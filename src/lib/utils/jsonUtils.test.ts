import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  numberAt,
  objectAt,
  parseJsonContainer,
  textAt,
  trimmedTextAt,
} from './jsonUtils';

describe('parseJsonContainer', () => {
  it('keeps objects and arrays', () => {
    const jsonContainer = parseJsonContainer('{"key":{"nested":null}}');
    expect(jsonContainer).toEqual({ key: { nested: null } });
    const twoJsonContainer = parseJsonContainer('[1,"two"]');
    expect(twoJsonContainer).toEqual([1, 'two']);
  });

  it('yields null for primitives', () => {
    const jsonContainer = parseJsonContainer('42');
    expect(jsonContainer).toBeNull();
    const textJsonContainer = parseJsonContainer('"text"');
    expect(textJsonContainer).toBeNull();
    const nullJsonContainer = parseJsonContainer('null');
    expect(nullJsonContainer).toBeNull();
  });

  it('yields null for text that is not JSON', () => {
    const jsonContainer = parseJsonContainer('{unterminated');
    expect(jsonContainer).toBeNull();
    const secondJsonContainer = parseJsonContainer('');
    expect(secondJsonContainer).toBeNull();
  });
});

describe('field readers', () => {
  const source = {
    nested: { deep: true },
    name: 'x',
    empty: '',
    count: 3,
    huge: Number.POSITIVE_INFINITY,
  };

  it('reads an object, a non-empty string and a finite number under a key', () => {
    const secondObjectAt = objectAt(source, 'nested');
    expect(secondObjectAt).toEqual({ deep: true });
    const thirdObjectAt = objectAt(source, 'name');
    expect(thirdObjectAt).toBeUndefined();
    const notAnObjectAt = objectAt('not an object', 'nested');
    expect(notAnObjectAt).toBeUndefined();
    const secondTextAt = textAt(source, 'name');
    expect(secondTextAt).toBe('x');
    const thirdTextAt = textAt(source, 'empty');
    expect(thirdTextAt).toBeUndefined();
    const fourthTextAt = textAt(undefined, 'name');
    expect(fourthTextAt).toBeUndefined();
    const a1TrimmedTextAt = trimmedTextAt({ id: '  a1 ' }, 'id');
    expect(a1TrimmedTextAt).toBe('a1');
    const secondTrimmedTextAt = trimmedTextAt({ id: '   ' }, 'id');
    expect(secondTrimmedTextAt).toBeUndefined();
    const secondNumberAt = numberAt(source, 'count');
    expect(secondNumberAt).toBe(3);
    const thirdNumberAt = numberAt(source, 'huge');
    expect(thirdNumberAt).toBeUndefined();
    const fourthNumberAt = numberAt(null, 'count');
    expect(fourthNumberAt).toBeUndefined();
  });
});
