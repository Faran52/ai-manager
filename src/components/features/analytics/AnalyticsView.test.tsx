import {
  act,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { AnalyticsView } from './AnalyticsView';

import type { AsyncStatus } from '@features/history-data';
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
  models: [
    {
      model: 'claude-sonnet-5',
      requests: 8,
      inputTokens: 2_000,
      outputTokens: 1_000,
      costUsd: 0.4,
    },
    {
      model: 'gpt-5.5',
      requests: 2,
      inputTokens: 300,
      outputTokens: 200,
    },
  ],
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

const renderView = (
  projectStats: ProjectStats | null = stats,
  status: AsyncStatus = 'ready',
  onOpenSession = vi.fn(),
) => {
  const view = render(
    <AnalyticsView
      stats={projectStats}
      status={status}
      projectName="webapp"
      onOpenSession={onOpenSession}
    />,
  );

  return view;
};

const settled = async (view: ReturnType<typeof renderView>) => {
  await act(async () => {
    await Promise.resolve();
  });

  return view;
};

test('shows project loading and empty states', async () => {
  const view = await settled(renderView(null, 'loading'));

  expect(screen.getByRole('status')).toBeDefined();
  expect(screen.getByText('Loading analytics')).toBeDefined();

  view.rerender(
    <AnalyticsView
      stats={null}
      status="ready"
      projectName="webapp"
      onOpenSession={vi.fn()}
    />,
  );

  expect(await screen.findByText(/No analytics for webapp/)).toBeDefined();
});

test('renders project metrics, panels and opens a top session', async () => {
  const onOpenSession = vi.fn();

  renderView(stats, 'ready', onOpenSession);

  expect(screen.getByText('12k')).toBeDefined();
  expect(screen.getAllByText('3.5k').length).toBeGreaterThan(0);
  expect(screen.getAllByText('$0.40')).toHaveLength(2);
  expect(screen.getByText('claude-sonnet-5')).toBeDefined();
  expect(screen.getByText('Bash')).toBeDefined();
  expect(screen.getByText('Big one')).toBeDefined();
  expect(document.querySelector('[data-activity-heatmap]')).not.toBeNull();

  await userEvent.click(screen.getByText('Big one'));

  expect(onOpenSession).toHaveBeenCalledWith(stats.topSessions[0]);
});

test('renders project analytics without ranked sessions', async () => {
  await settled(renderView({
    ...stats,
    topSessions: [],
  }));

  expect(document.querySelector('[data-top-sessions]')).not.toBeNull();
});

test('labels project metrics without recorded usage', async () => {
  await settled(renderView({
    ...stats,
    totals: {
      ...stats.totals,
      usageRecorded: false,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      billingTokens: 0,
      costUsd: 0,
    },
  }));

  expect(screen.getByText('Not recorded')).toBeDefined();
  expect(screen.getByText("Token activity isn't recorded for this agent.")).toBeDefined();
  expect(document.querySelector('[data-activity-heatmap]')).toBeNull();
});

test('shows the session id when a ranked session has no title', async () => {
  await settled(renderView({
    ...stats,
    topSessions: [{
      filePath: '/z.jsonl',
      sessionId: 'zzz',
      title: undefined,
      tokens: 1,
      messages: 1,
      lastTimestampMs: 0,
      projectId: 'p',
      agent: 'claude',
    }],
  }));

  expect(screen.getByText('zzz')).toBeDefined();
});

test('shows a project error state', async () => {
  await settled(renderView(null, 'error'));

  expect(screen.getByText("Couldn't load analytics for webapp")).toBeDefined();
  expect(screen.getByText('Try refreshing from the header.')).toBeDefined();
});
