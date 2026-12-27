import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ReportMetrics } from './ReportMetrics';

import type { ProjectStats } from '@services/stats/statsService';

const stats: ProjectStats = {
  projectId: 'p',
  totals: {
    usageRecorded: true,
    sessions: 3,
    messages: 12_000,
    inputTokens: 1_000,
    outputTokens: 2_000,
    cacheCreationTokens: 0,
    cacheReadTokens: 500,
    billingTokens: 3_500,
    costUsd: 0.4,
  },
  models: [{
    model: 'priced',
    requests: 1,
    inputTokens: 1,
    outputTokens: 1,
    costUsd: 0.4,
  }],
  tools: [],
  activity: [],
  topSessions: [],
};

test('shows the headline figures', () => {
  render(<ReportMetrics stats={stats} />);

  expect(screen.getByText('3')).toBeDefined();
  expect(screen.getByText('12k')).toBeDefined();
  expect(screen.getByText('3.5k')).toBeDefined();
  expect(screen.getByText('$0.40')).toBeDefined();
});

test('invents no cost when no model has a price', () => {
  render(
    <ReportMetrics
      stats={{
        ...stats,
        models: [{
          model: 'unpriced',
          requests: 1,
          inputTokens: 1,
          outputTokens: 1,
        }],
      }}
    />,
  );

  expect(screen.queryByText('Cost, estimated')).toBeNull();
});

test('says so when the agent recorded no usage at all', () => {
  render(
    <ReportMetrics
      stats={{
        ...stats,
        totals: {
          ...stats.totals,
          usageRecorded: false,
        },
      }}
    />,
  );

  expect(screen.getByText('Not recorded')).toBeDefined();
});
