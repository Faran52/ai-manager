import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
} from 'vitest';

import { DayBars } from './DayBars';

import type { DayActivity } from '@services/stats/statsService';

const TODAY = '2026-12-31';
const ACTIVITY: readonly DayActivity[] = [
  {
    date: '2026-12-30',
    messages: 1,
    tokens: 50,
  },
  {
    date: TODAY,
    messages: 1,
    tokens: 200,
  },
];

const heightOf = (date: string): string | undefined => {
  const bar = document.querySelector<HTMLElement>(`[data-date="${date}"] > span`);

  return bar?.style.getPropertyValue('--x-height');
};

test('scales each day against the busiest one and names both ends', () => {
  render(
    <DayBars
      days={7}
      today={TODAY}
      activity={ACTIVITY}
    />,
  );

  const busiest = heightOf(TODAY);
  const quieter = heightOf('2026-12-30');
  const from = screen.getByText('Dec 25');
  const to = screen.getByText('Dec 31');

  expect(busiest).toBe('100%');
  expect(quieter).toBe('25%');
  expect(from).toBeDefined();
  expect(to).toBeDefined();
});

test('marks the days with nothing in them, so they still show', () => {
  render(
    <DayBars
      days={7}
      today={TODAY}
      activity={ACTIVITY}
    />,
  );

  const idle = [...document.querySelectorAll('[data-idle]')]
    .map((day) => {
      return day.getAttribute('data-date');
    });

  expect(idle).toEqual([
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
    '2026-12-29',
  ]);
});

test('tells the tokens of a day on hover, a quiet one too', async () => {
  const user = userEvent.setup();

  render(
    <DayBars
      days={7}
      today={TODAY}
      activity={ACTIVITY}
    />,
  );

  const quiet = document.querySelector('[data-date="2026-12-26"]');
  const busy = document.querySelector(`[data-date="${TODAY}"]`);

  if (quiet == null || busy == null) {
    throw new Error('day not found');
  }

  await user.hover(busy);
  const busyTip = await screen.findByText('Dec 31 · 200 tokens');
  expect(busyTip).toBeDefined();

  await user.hover(quiet);
  const quietTip = await screen.findByText('Dec 26 · 0 tokens');
  expect(quietTip).toBeDefined();
});

test('draws flat days when nothing was used', () => {
  render(
    <DayBars
      days={7}
      today={TODAY}
      activity={[]}
    />,
  );

  const height = heightOf(TODAY);
  expect(height).toBe('0%');
});
