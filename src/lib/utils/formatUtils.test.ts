import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  formatClock,
  formatCost,
  formatDateTime,
  formatDayLabel,
  formatDurationMs,
  formatTimeAgo,
  formatTokens,
  shortPath,
  sizeLabel,
  truncate,
} from './formatUtils';

describe('formatTokens', () => {
  test('keeps small counts as plain numbers', () => {
    const tokens = formatTokens(999);
    expect(tokens).toBe('999');
  });

  test('abbreviates thousands with one decimal below 10k', () => {
    const tokens = formatTokens(1_234);
    expect(tokens).toBe('1.2k');
    const secondTokens = formatTokens(12_345);
    expect(secondTokens).toBe('12k');
  });

  test('abbreviates millions', () => {
    const tokens = formatTokens(1_234_567);
    expect(tokens).toBe('1.2M');
    const secondTokens = formatTokens(12_000_000);
    expect(secondTokens).toBe('12M');
  });

  test('abbreviates billions instead of a four-digit million count', () => {
    const tokens = formatTokens(10_571_000_000);
    expect(tokens).toBe('11B');
    const secondTokens = formatTokens(1_250_000_000);
    expect(secondTokens).toBe('1.3B');
  });
});

describe('formatCost', () => {
  test('shows sub-cent costs with a marker and rounds the rest', () => {
    const cost = formatCost(0.001);
    expect(cost).toBe('<$0.01');
    const secondCost = formatCost(0.5);
    expect(secondCost).toBe('$0.50');
    const thirdCost = formatCost(0);
    expect(thirdCost).toBe('$0.00');
  });
});

describe('formatDurationMs', () => {
  test('picks the friendliest unit', () => {
    const durationMs = formatDurationMs(30_000);
    expect(durationMs).toBe('30s');
    const secondDurationMs = formatDurationMs(120_000);
    expect(secondDurationMs).toBe('2m');
    const thirdDurationMs = formatDurationMs(5_400_000);
    expect(thirdDurationMs).toBe('1.5h');
  });
});

describe('formatTimeAgo', () => {
  const now = Date.UTC(2026, 0, 10, 12, 0, 0);

  test('buckets elapsed time into friendly labels', () => {
    const timeAgo = formatTimeAgo(now - 30_000, now);
    expect(timeAgo).toBe('now');
    const secondTimeAgo = formatTimeAgo(now - 5 * 60_000, now);
    expect(secondTimeAgo).toBe('5m ago');
    const thirdTimeAgo = formatTimeAgo(now - 3 * 3_600_000, now);
    expect(thirdTimeAgo).toBe('3h ago');
    const fourthTimeAgo = formatTimeAgo(now - 2 * 86_400_000, now);
    expect(fourthTimeAgo).toBe('2d ago');
  });

  test('renders each locale in its own words', () => {
    const timeAgo = formatTimeAgo(now - 2 * 86_400_000, now, 'ar');
    expect(timeAgo).toContain('يومين');
    const secondTimeAgo = formatTimeAgo(now - 3 * 3_600_000, now, 'ja');
    expect(secondTimeAgo).toBe('3時間前');
  });

  test('falls back to a date for older timestamps', () => {
    const label = formatTimeAgo(Date.UTC(2025, 5, 1), now);

    expect(label).toMatch(/2025/u);
  });
});

describe('formatDateTime', () => {
  test('renders day month year with time', () => {
    const label = formatDateTime(Date.UTC(2026, 2, 5, 14, 30));

    expect(label).toContain('2026');
  });
});

describe('formatTimeAgo boundaries', () => {
  const now = Date.UTC(2026, 0, 10, 12, 0, 0);

  test('uses dates beyond thirty days', () => {
    const timeAgo = formatTimeAgo(now - 31 * 86_400_000, now);
    expect(timeAgo).not.toBe('31d ago');
  });
});

describe('shortPath', () => {
  test('shows the path relative to the project when it lives inside it', () => {
    const workAppShortPath = shortPath('/work/app/CLAUDE.md', '/work/app');
    expect(workAppShortPath).toBe('CLAUDE.md');
    const secondShortPath = shortPath('/work/app/rules/a.md', '/work/app');
    expect(secondShortPath).toBe('rules/a.md');
  });

  test('keeps sibling directories intact instead of eating their prefix', () => {
    const workApp2ShortPath = shortPath('/work/app2/file.md', '/work/app');
    expect(workApp2ShortPath).toBe('/work/app2/file.md');
  });

  test('collapses the home directory to a tilde elsewhere', () => {
    const usersFaranShortPath = shortPath('/Users/faran/settings.json', '/work/app');
    expect(usersFaranShortPath).toBe('~/settings.json');
    const homeDevShortPath = shortPath('/home/dev/settings.json', '');
    expect(homeDevShortPath).toBe('~/settings.json');
  });

  test('leaves unrelated absolute paths untouched', () => {
    const optToolShortPath = shortPath('/opt/tool/config.json', '/work/app');
    expect(optToolShortPath).toBe('/opt/tool/config.json');
  });
});

describe('sizeLabel', () => {
  test('labels small files in bytes', () => {
    const secondSizeLabel = sizeLabel(0);
    expect(secondSizeLabel).toBe('0B');
    const thirdSizeLabel = sizeLabel(1023);
    expect(thirdSizeLabel).toBe('1023B');
  });

  test('labels files from one kilobyte up', () => {
    const secondSizeLabel = sizeLabel(1024);
    expect(secondSizeLabel).toBe('1KB');
    const thirdSizeLabel = sizeLabel(1600);
    expect(thirdSizeLabel).toBe('2KB');
  });

  test('labels large files in megabytes', () => {
    const secondSizeLabel = sizeLabel(1024 * 1024);
    expect(secondSizeLabel).toBe('1MB');
    const thirdSizeLabel = sizeLabel(5 * 1024 * 1024 + 400_000);
    expect(thirdSizeLabel).toBe('5MB');
  });

  test('labels anything past a gigabyte to one decimal', () => {
    const secondSizeLabel = sizeLabel(1268 * 1024 * 1024);
    expect(secondSizeLabel).toBe('1.2GB');
  });
});

describe('truncate boundaries', () => {
  test('never returns more characters than asked for', () => {
    const abcdeTruncate = truncate('abcde', 5);
    expect(abcdeTruncate).toBe('abcde');
    const secondTruncate = truncate('abcde', 4);
    expect(secondTruncate).toBe('abc…');
    const thirdTruncate = truncate('abcde', 1);
    expect(thirdTruncate).toBe('…');
    const fourthTruncate = truncate('abcde', 0);
    expect(fourthTruncate).toBe('');
  });
});

describe('formatClock', () => {
  test('reads a wall clock out of a timestamp', () => {
    const clock = formatClock(Date.parse('2026-06-01T14:32:00Z'));
    expect(clock).toMatch(/^\d{2}:\d{2}$/u);
  });
});

describe('formatDayLabel', () => {
  const now = Date.parse('2026-08-28T12:00:00Z');

  test('names today and yesterday instead of dating them', () => {
    const dayLabel = formatDayLabel(now - 2 * 3_600_000, now);
    expect(dayLabel).toBe('today');
    const secondDayLabel = formatDayLabel(now - 26 * 3_600_000, now);
    expect(secondDayLabel).toBe('yesterday');
  });

  test('writes an older day out in full', () => {
    const dayLabel = formatDayLabel(Date.parse('2026-06-27T10:00:00Z'), now);
    expect(dayLabel).toContain('June 27, 2026');
  });

  test('treats a day in the future as today rather than counting backwards', () => {
    const dayLabel = formatDayLabel(now + 2 * 3_600_000, now);
    expect(dayLabel).toBe('today');
  });
});
