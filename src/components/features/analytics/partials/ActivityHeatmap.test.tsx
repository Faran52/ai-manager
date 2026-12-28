import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { render } from '@mocks/render';

import { ActivityHeatmap } from './ActivityHeatmap';

import type { DayActivity } from '@services/stats/statsService';
import type { ComponentProps } from 'react';

describe('ActivityHeatmap', () => {
  test('maps token volume onto four intensity levels', () => {
    const today = new Date();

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

    expect(cells).toHaveLength(9 * 7);
  });
});

describe('ActivityHeatmap idle grid', () => {
  test('renders an all-idle grid without activity', () => {
    render(<ActivityHeatmap activity={[]} />);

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
    render(<ActivityHeatmap activity={[]} />);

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
    render(<ActivityHeatmap activity={[]} />);

    const lessText = screen.getByText('Less');
    expect(lessText).toBeDefined();
    const moreText = screen.getByText('More');
    expect(moreText).toBeDefined();
  });
});

describe('ActivityHeatmap hover', () => {
  test('shows one shared tooltip for whichever cell is under the pointer', async () => {
    const user = userEvent.setup();
    const today = new Date();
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
      <ActivityHeatmap activity={activity} />,
    );

    const cell = document.querySelector(`[data-date="${iso}"]`);

    expect(cell).not.toBeNull();

    if (cell == null) {
      throw new Error('cell not found');
    }

    await user.hover(cell);
    const tooltip = (await screen.findByRole('tooltip'));
    expect(tooltip.textContent).toBe(`${iso} · 400 tokens`);

    await user.unhover(screen.getByRole('img', { name: 'daily activity heatmap' }));

    const tooltipTooltip = screen.queryByRole('tooltip');
    expect(tooltipTooltip).toBeNull();
  });
});
