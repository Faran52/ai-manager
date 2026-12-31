import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { WEEKS_SHOWN } from '../constants';

import { ActivityHeatmap } from './ActivityHeatmap';

import type { DayActivity } from '@services/stats/statsService';
import type { ComponentProps } from 'react';

const TODAY = '2026-12-31';

describe('ActivityHeatmap', () => {
  test('maps token volume onto four intensity levels', () => {
    const today = new Date(TODAY);

    const day = (offset: number, tokens: number): DayActivity => {
      const date = new Date(today);

      date.setUTCDate(date.getUTCDate() - offset);

      const dayActivity: DayActivity = {
        date: date
          .toISOString()
          .slice(0, 10),
        messages: 1,
        tokens,
      };
      return dayActivity;
    };

    const activity: ComponentProps<typeof ActivityHeatmap>['activity'] = [
      day(1, 400),
      day(2, 200),
      day(3, 50),
      day(4, 10),
      day(5, 0),
    ];

    render(
      <ActivityHeatmap
        activity={activity}
        today={TODAY}
      />,
    );

    const cells = document.querySelectorAll('[data-activity-heatmap] span[data-level]');
    const mapped = [...cells]
      .map((cell) => {
        const pair: [string | null, boolean] = [cell.getAttribute('data-level'), true];
        return pair;
      });
    const levels = new Map(mapped);

    const items = [
      '0',
      '1',
      '2',
      '3',
    ] as const;

    for (const level of items) {
      const present = levels.has(level);
      expect(present).toBe(true);
    }

    expect(cells).toHaveLength(WEEKS_SHOWN * 7);
  });
});

describe('ActivityHeatmap idle grid', () => {
  test('renders an all-idle grid without activity', () => {
    render(<ActivityHeatmap activity={[]} today={TODAY} />);

    const cells = document.querySelectorAll('[data-activity-heatmap] span[data-level]');

    expect(cells.length).toBeGreaterThan(0);

    const every = [...cells]
      .every((cell) => {
        return cell.getAttribute('data-level') === '0';
      });
    expect(every).toBe(true);
  });
});

describe('ActivityHeatmap reference points', () => {
  test('names the weekdays and the months the grid spans', () => {
    render(<ActivityHeatmap activity={[]} today={TODAY} />);

    const labels = [...document.querySelectorAll('[data-activity-heatmap] span')]
      .map((span) => {
        return span.textContent.trim();
      })
      .filter((text) => {
        return text.length > 0;
      });

    expect(labels).toContain('Mon');
    expect(labels).toContain('Wed');
    expect(labels).toContain('Fri');

    const shownDays = [
      'Mon',
      'Wed',
      'Fri',
    ];

    expect(labels
      .filter((text) => {
        return /^[A-Z][a-z]{2}$/u.test(text) && !shownDays.includes(text);
      }).length).toBeGreaterThan(1);
  });

  test('says which end of the scale is which', () => {
    render(<ActivityHeatmap activity={[]} today={TODAY} />);

    const lessText = screen.getByText('Less');
    expect(lessText).toBeDefined();
    const moreText = screen.getByText('More');
    expect(moreText).toBeDefined();
    const swatches = lessText.parentElement?.querySelectorAll('[data-level]') ?? [];
    const levels = [...swatches]
      .map((swatch) => {
        return swatch.getAttribute('data-level');
      });

    expect(levels).toEqual([
      '0',
      '1',
      '2',
      '3',
    ]);
  });
});

describe('ActivityHeatmap hover', () => {
  test('shows one shared tooltip for whichever cell is under the pointer', async () => {
    const user = userEvent.setup();
    const today = new Date(TODAY);
    const date = new Date(today);

    date.setUTCDate(date.getUTCDate() - 1);
    const iso = date
      .toISOString()
      .slice(0, 10);

    const activity: ComponentProps<typeof ActivityHeatmap>['activity'] = [{
      date: iso,
      messages: 1,
      tokens: 400,
    }];

    render(
      <ActivityHeatmap activity={activity} today={TODAY} />,
    );

    const cell = document.querySelector(`[data-date="${iso}"]`);

    expect(cell).not.toBeNull();

    if (cell == null) {
      throw new Error('cell not found');
    }

    await user.hover(cell);
    const tooltip = (await screen.findByRole('tooltip'));
    expect(tooltip.textContent).toBe('Dec 30 · 400 tokens');

    // The day before has nothing recorded, and says so in the same tooltip.
    date.setUTCDate(date.getUTCDate() - 1);
    const quiet = date
      .toISOString()
      .slice(0, 10);
    const quietCell = document.querySelector(`[data-date="${quiet}"]`);

    if (quietCell == null) {
      throw new Error('quiet cell not found');
    }

    await user.hover(quietCell);

    await waitFor(() => {
      expect(tooltip.textContent).toBe('Dec 29 · 0 tokens');
    });

    await user.unhover(quietCell);

    await waitFor(() => {
      const left = screen.queryByRole('tooltip');
      expect(left).toBeNull();
    });
  });
});
