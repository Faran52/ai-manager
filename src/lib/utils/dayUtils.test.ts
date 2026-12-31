import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import {
  daysBefore,
  formatDay,
  localDayOf,
} from './dayUtils';

afterEach(() => {
  vi.unstubAllEnvs();
});

test('files a late evening under the day of this computer, not of UTC', () => {
  const instant = '2026-07-01T20:30:00.000Z';

  vi.stubEnv('TZ', 'Asia/Karachi');
  const karachi = localDayOf(instant);
  vi.stubEnv('TZ', 'America/New_York');
  const newYork = localDayOf(instant);

  expect(karachi).toBe('2026-07-02');
  expect(newYork).toBe('2026-07-01');
});

test('has no day for a missing or broken time', () => {
  const missing = localDayOf('');
  const broken = localDayOf('yesterday');

  expect(missing).toBe('');
  expect(broken).toBe('');
});

test('counts back over a month end', () => {
  const day = daysBefore('2026-03-01', 1);

  expect(day).toBe('2026-02-28');
});

test('names a day in the asked language', () => {
  const english = formatDay('2026-12-31', 'en');
  const japanese = formatDay('2026-12-31', 'ja');

  expect(english).toBe('Dec 31');
  expect(japanese).toBe('12月31日');
});
