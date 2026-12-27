import { DATE_FILTERS, withinDateFilter } from './dateFilterUtils';

const NOW = Date.parse('2026-08-28T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

describe('withinDateFilter', () => {
  test('all time keeps everything, however old', () => {
    const secondWithinDateFilter = withinDateFilter(0, 'all', NOW);
    expect(secondWithinDateFilter).toBe(true);
  });

  test('today is the calendar day, not the last 24 hours', () => {
    const startOfToday = new Date(NOW).setHours(0, 0, 0, 0);

    const secondWithinDateFilter = withinDateFilter(startOfToday, 'today', NOW);
    expect(secondWithinDateFilter).toBe(true);
    const thirdWithinDateFilter = withinDateFilter(startOfToday - 1, 'today', NOW);
    expect(thirdWithinDateFilter).toBe(false);
  });

  test('the rest are rolling windows back from now', () => {
    const secondWithinDateFilter = withinDateFilter(NOW - 6 * DAY, 'week', NOW);
    expect(secondWithinDateFilter).toBe(true);
    const thirdWithinDateFilter = withinDateFilter(NOW - 8 * DAY, 'week', NOW);
    expect(thirdWithinDateFilter).toBe(false);
    const fourthWithinDateFilter = withinDateFilter(NOW - 25 * DAY, 'month', NOW);
    expect(fourthWithinDateFilter).toBe(true);
    const fifthWithinDateFilter = withinDateFilter(NOW - 80 * DAY, 'month', NOW);
    expect(fifthWithinDateFilter).toBe(false);
    const sixthWithinDateFilter = withinDateFilter(NOW - 80 * DAY, 'quarter', NOW);
    expect(sixthWithinDateFilter).toBe(true);
  });

  test('lists every choice the funnel offers', () => {
    expect(DATE_FILTERS).toEqual([
      'all',
      'today',
      'week',
      'month',
      'quarter',
    ]);
  });
});
