import {
  describe,
  expect,
  test,
} from 'vitest';

import { epochMillis } from './epochUtils';

describe('epochMillis', () => {
  const iso = (value: number): string | undefined => {
    const millis = epochMillis(value);

    return millis == null ? undefined : new Date(millis).toISOString();
  };

  test('reads the same instant from seconds, milliseconds, microseconds and nanoseconds', () => {
    const secondIso = iso(1_767_225_600);
    expect(secondIso).toBe('2026-01-01T00:00:00.000Z');
    const thirdIso = iso(1_767_225_600_000);
    expect(thirdIso).toBe('2026-01-01T00:00:00.000Z');
    const fourthIso = iso(1_767_225_600_000_000);
    expect(fourthIso).toBe('2026-01-01T00:00:00.000Z');
    const fifthIso = iso(1_767_225_600_000_000_000);
    expect(fifthIso).toBe('2026-01-01T00:00:00.000Z');
  });

  test('refuses a number too small to be a date', () => {
    const secondEpochMillis = epochMillis(7);
    expect(secondEpochMillis).toBeUndefined();
    const thirdEpochMillis = epochMillis(0);
    expect(thirdEpochMillis).toBeUndefined();
    const fourthEpochMillis = epochMillis(-1);
    expect(fourthEpochMillis).toBeUndefined();
  });

  test('refuses a value Date cannot represent', () => {
    const secondEpochMillis = epochMillis(Number.NaN);
    expect(secondEpochMillis).toBeUndefined();
    const thirdEpochMillis = epochMillis(Number.POSITIVE_INFINITY);
    expect(thirdEpochMillis).toBeUndefined();
    const fourthEpochMillis = epochMillis(Number.MAX_VALUE);
    expect(fourthEpochMillis).toBeUndefined();
  });
});
