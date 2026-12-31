import {
  render,
  screen,
} from '@testing-library/react';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { AnalyticsReport, type AnalyticsReportProps } from './AnalyticsReport';

import type { ProjectStats } from '@services/stats/statsService';

const STATS: ProjectStats = {
  projectId: 'p',
  today: '2026-12-31',
  totals: {
    usageRecorded: true,
    sessions: 3,
    messages: 12,
    inputTokens: 1_000,
    outputTokens: 2_000,
    cacheCreationTokens: 0,
    cacheReadTokens: 500,
    billingTokens: 3_500,
    costUsd: 0.4,
  },
  models: [{
    model: 'claude-sonnet-5',
    requests: 8,
    inputTokens: 2_000,
    outputTokens: 1_000,
    costUsd: 0.4,
  }],
  tools: [{
    tool: 'Bash',
    count: 9,
  }],
  activity: [],
  topSessions: [{
    filePath: '/a.jsonl',
    sessionId: 'a',
    title: 'Big one',
    tokens: 900,
    messages: 5,
    lastTimestampMs: Date.UTC(2026, 0, 1),
    projectId: 'p',
    agent: 'claude',
  }],
};

const report = (
  stats: ProjectStats = STATS,
  range: AnalyticsReportProps['range'] = 'all',
): ReturnType<typeof render> => {
  return render(
    <AnalyticsReport
      stats={stats}
      range={range}
      onOpenSession={vi.fn()}
    />,
  );
};

const headings = (): readonly (string | null)[] => {
  return screen.getAllByRole('heading')
    .map((heading) => {
      return heading.textContent;
    });
};

describe('AnalyticsReport', () => {
  test('reads down from the figures to the biggest sessions', () => {
    report();

    const secondHeadings = headings();

    expect(secondHeadings).toEqual([
      'Activity',
      'Models',
      'Tools',
      'Biggest chats',
    ]);

    const costEstimatedText = screen.getByText('Cost, estimated');
    expect(costEstimatedText).toBeDefined();
    const texts = screen.getAllByText('$0.40');
    expect(texts).toHaveLength(2);
  });

  test('says so instead of drawing a heatmap with nothing behind it', () => {
    report({
      ...STATS,
      totals: {
        ...STATS.totals,
        usageRecorded: false,
      },
    });

    const tokenActivityIsnText = screen.getByText(/Token activity isn/u);
    expect(tokenActivityIsnText).toBeDefined();
    const activityHeatmap = document.querySelector('[data-activity-heatmap]');
    expect(activityHeatmap).toBeNull();
    const turnsText = screen.getByText('5 turns');
    expect(turnsText).toBeDefined();
    const text = screen.queryByText('900');
    expect(text).toBeNull();
  });

  test('draws one bar for each day of a short period', () => {
    report(STATS, '7');

    const bars = document.querySelectorAll('[data-day-bars] [data-date]');
    expect(bars).toHaveLength(7);
    const heatmap = document.querySelector('[data-activity-heatmap]');
    expect(heatmap).toBeNull();
  });
});
