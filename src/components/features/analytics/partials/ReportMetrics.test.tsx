import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ReportMetrics } from './ReportMetrics';

import type { ProjectStats } from '@services/stats/statsService';

const stats: ProjectStats = {
  projectId: 'p',
  today: '2026-12-31',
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

  const text = screen.getByText('3');
  expect(text).toBeDefined();
  const secondText = screen.getByText('12k');
  expect(secondText).toBeDefined();
  const thirdText = screen.getByText('3.5k');
  expect(thirdText).toBeDefined();
  const fourthText = screen.getByText('$0.40');
  expect(fourthText).toBeDefined();
});

test('invents no cost when no model has a price', () => {
  const secondStats = {
    ...stats,
    models: [{
      model: 'unpriced',
      requests: 1,
      inputTokens: 1,
      outputTokens: 1,
    }],
  };

  render(
    <ReportMetrics
      stats={secondStats}
    />,
  );

  const costEstimatedText = screen.queryByText('Cost, estimated');
  expect(costEstimatedText).toBeNull();
});

test('says so when the agent recorded no usage at all', () => {
  const secondStats = {
    ...stats,
    totals: {
      ...stats.totals,
      usageRecorded: false,
    },
  };

  render(
    <ReportMetrics
      stats={secondStats}
    />,
  );

  const notRecordedText = screen.getByText('Not recorded');
  expect(notRecordedText).toBeDefined();
});
