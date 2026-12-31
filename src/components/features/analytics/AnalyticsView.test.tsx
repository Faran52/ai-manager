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

import type { ProjectSummary } from '@services/history/historyService';
import type { ProjectStats } from '@services/stats/statsService';
import type { AsyncStatus } from '../history-data';

const PROJECT: ProjectSummary = {
  agent: 'claude',
  id: 'p',
  name: 'webapp',
  sessionCount: 3,
  messageCount: 12,
  lastActivityMs: 1,
};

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
      project={PROJECT}
      range="all"
      onRangeChange={vi.fn()}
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

  const status = screen.getByRole('status');
  expect(status).toBeDefined();
  const loadingAnalyticsText = screen.getByText('Loading analytics');
  expect(loadingAnalyticsText).toBeDefined();

  view.rerender(
    <AnalyticsView
      stats={null}
      status="ready"
      project={PROJECT}
      range="all"
      onRangeChange={vi.fn()}
      onOpenSession={vi.fn()}
    />,
  );

  const noAnalyticsForText = await screen.findByText(/No analytics for webapp/);
  expect(noAnalyticsForText).toBeDefined();
});

test('renders project metrics, panels and opens a top session', async () => {
  const onOpenSession = vi.fn();

  renderView(stats, 'ready', onOpenSession);

  const text = screen.getByText('12k');
  expect(text).toBeDefined();
  expect(screen.getAllByText('3.5k').length).toBeGreaterThan(0);
  const texts = screen.getAllByText('$0.40');
  expect(texts).toHaveLength(2);
  const claudeSonnetText = screen.getByText('claude-sonnet-5');
  expect(claudeSonnetText).toBeDefined();
  const bashText = screen.getByText('Bash');
  expect(bashText).toBeDefined();
  const bigOneText = screen.getByText('Big one');
  expect(bigOneText).toBeDefined();
  const activityHeatmap = document.querySelector('[data-activity-heatmap]');
  expect(activityHeatmap).not.toBeNull();

  await userEvent.click(screen.getByText('Big one'));

  expect(onOpenSession).toHaveBeenCalledWith(stats.topSessions[0]);
});

test('renders project analytics without ranked sessions', async () => {
  await settled(renderView({
    ...stats,
    topSessions: [],
  }));

  const topSessions = document.querySelector('[data-top-sessions]');
  expect(topSessions).not.toBeNull();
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

  const notRecordedText = screen.getByText('Not recorded');
  expect(notRecordedText).toBeDefined();
  const tokenActivityIsnText = screen.getByText("Token activity isn't recorded for this agent.");
  expect(tokenActivityIsnText).toBeDefined();
  const activityHeatmap = document.querySelector('[data-activity-heatmap]');
  expect(activityHeatmap).toBeNull();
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

  const zzzText = screen.getByText('zzz');
  expect(zzzText).toBeDefined();
});

test('shows a project error state', async () => {
  await settled(renderView(null, 'error'));

  const couldnTLoadText = screen.getByText("Couldn't load analytics for webapp");
  expect(couldnTLoadText).toBeDefined();
  const tryRefreshingFromText = screen.getByText('Try refreshing from the header.');
  expect(tryRefreshingFromText).toBeDefined();
});

test('names the agent and passes on a new period', async () => {
  const onRangeChange = vi.fn();

  render(
    <AnalyticsView
      stats={stats}
      status="ready"
      project={PROJECT}
      range="30"
      onRangeChange={onRangeChange}
      onOpenSession={vi.fn()}
    />,
  );

  const agent = screen.getByText('Claude Code');
  expect(agent).toBeDefined();

  await userEvent.click(screen.getByText('7 days'));

  expect(onRangeChange).toHaveBeenCalledWith('7');
});

test.each([
  ['7', 'Nothing in this period'],
  ['all', 'No analytics for webapp'],
] as const)('keeps the period switch when %s holds no chats', (range, title) => {
  const quiet: ProjectStats = {
    ...stats,
    totals: {
      ...stats.totals,
      sessions: 0,
    },
  };

  render(
    <AnalyticsView
      stats={quiet}
      status="ready"
      project={PROJECT}
      range={range}
      onRangeChange={vi.fn()}
      onOpenSession={vi.fn()}
    />,
  );

  const notice = screen.getByText(title);
  expect(notice).toBeDefined();
  const wider = screen.getByText('All time');
  expect(wider).toBeDefined();
  const metrics = document.querySelector('[data-report-metrics]');
  expect(metrics).toBeNull();
});

test.each([
  ['loading', 'Loading analytics'],
  ['ready', 'No project selected'],
] as const)('without a project, %s shows its own state', async (status, text) => {
  render(
    <AnalyticsView
      stats={null}
      status={status}
      project={null}
      range="30"
      onRangeChange={vi.fn()}
      onOpenSession={vi.fn()}
    />,
  );

  const shown = await screen.findByText(text);
  expect(shown).toBeDefined();
});
