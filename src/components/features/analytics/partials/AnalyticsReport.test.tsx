import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { AnalyticsReport } from './AnalyticsReport';

import type { ProjectStats } from '@services/stats/statsService';

const STATS: ProjectStats = {
  projectId: 'p',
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

const report = (stats: ProjectStats = STATS): ReturnType<typeof render> => {
  return render(<AnalyticsReport onOpenSession={vi.fn()} stats={stats} />);
};

const headings = (): readonly (string | null)[] => {
  return screen.getAllByRole('heading').map((heading) => {
    return heading.textContent;
  });
};

describe('AnalyticsReport', () => {
  test('reads down from the figures to the biggest sessions', () => {
    report();

    expect(headings()).toEqual(['Activity', 'Models', 'Tools', 'Biggest sessions']);
    expect(screen.getByText('Cost, estimated')).toBeDefined();
    expect(screen.getAllByText('$0.40')).toHaveLength(2);
  });

  test('says so instead of drawing a heatmap with nothing behind it', () => {
    report({
      ...STATS,
      totals: {
        ...STATS.totals,
        usageRecorded: false,
      },
    });

    expect(screen.getByText(/Token activity isn/u)).toBeDefined();
    expect(document.querySelector('[data-activity-heatmap]')).toBeNull();
    expect(screen.getByText('5 turns')).toBeDefined();
    expect(screen.queryByText('900')).toBeNull();
  });
});
