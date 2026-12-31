import {
  describe,
  expect,
  test,
} from 'vitest';

import { WASH_SCALE, WEEKS_SHOWN } from '../constants';

import {
  levelClass,
  levelFor,
  monthsOf,
  weeksTo,
} from './heatmapUtils';

describe('levelFor', () => {
  test('is idle without tokens or a peak', () => {
    const level = levelFor(0, 100);
    expect(level).toBe(0);
    const secondLevel = levelFor(50, 0);
    expect(secondLevel).toBe(0);
  });

  test('buckets against quarter and sixty percent of the peak', () => {
    const level = levelFor(24, 100);
    expect(level).toBe(1);
    const secondLevel = levelFor(25, 100);
    expect(secondLevel).toBe(2);
    const thirdLevel = levelFor(59, 100);
    expect(thirdLevel).toBe(2);
    const fourthLevel = levelFor(60, 100);
    expect(fourthLevel).toBe(3);
  });
});

describe('levelClass', () => {
  test('maps each level to its wash', () => {
    const secondLevelClass = levelClass(0, 100);
    expect(secondLevelClass).toBe(WASH_SCALE[0]);
    const thirdLevelClass = levelClass(10, 100);
    expect(thirdLevelClass).toBe('bg-primary/40');
    const fourthLevelClass = levelClass(30, 100);
    expect(fourthLevelClass).toBe('bg-primary/70');
    const fifthLevelClass = levelClass(90, 100);
    expect(fifthLevelClass).toBe('bg-primary');
  });
});

describe('weeksTo', () => {
  const FRIDAY = '2026-08-28';

  test('lays the span out as whole weeks that end on the current one', () => {
    const weeks = weeksTo([], FRIDAY, 'en');
    const last = weeks.at(-1);

    expect(weeks).toHaveLength(WEEKS_SHOWN);

    const every = weeks
      .every((week) => {
        return week.days.length === 7;
      });
    expect(every).toBe(true);

    expect(last?.days[0]?.date).toBe('2026-08-24');
    expect(last?.days.at(-1)?.date).toBe('2026-08-30');
  });

  test('starts every column on a Monday', () => {
    const every = weeksTo([], FRIDAY, 'en')
      .every((week) => {
        return new Date(`${String(week.days[0]?.date)}T00:00:00Z`).getUTCDay() === 1;
      });
    expect(every).toBe(true);
  });

  test('names a month on the first week that reaches it and no other', () => {
    const named = weeksTo([], FRIDAY, 'en')
      .filter((week) => {
        return week.month != null;
      });

    expect(named.length).toBeGreaterThan(1);

    const mapped = named
      .map((week) => {
        return week.month;
      });
    expect(new Set(mapped).size).toBe(named.length);
  });

  test('names the months in the language of the app', () => {
    const first = weeksTo([], FRIDAY, 'ja').at(0);

    expect(first?.month).toBe('3月');
  });

  test('carries a day its own totals and leaves the rest empty', () => {
    const weeks = weeksTo([{
      date: '2026-08-26',
      tokens: 900,
      messages: 4,
    }], FRIDAY, 'en');
    const days = weeks
      .flatMap((week) => {
        return week.days;
      });
    const busy = days
      .find((day) => {
        return day.date === '2026-08-26';
      });

    expect(busy?.tokens).toBe(900);
    expect(busy?.messages).toBe(4);

    const kept = days
      .filter((day) => {
        return day.tokens > 0;
      });
    expect(kept).toHaveLength(1);
  });
});

describe('monthsOf', () => {
  test('leaves a run of weeks unnamed until one names its month', () => {
    const months = monthsOf([
      {
        key: 'first',
        days: [],
      },
      {
        key: 'second',
        days: [],
        month: 'Feb',
      },
    ]);

    expect(months).toMatchObject([{ label: '' }, { label: 'Feb' }]);
  });
});
