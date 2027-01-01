import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import { TopSessions } from './TopSessions';

import type { SessionTokenTotals } from '@services/stats/statsService';

const session: SessionTokenTotals = {
  filePath: '/a.jsonl',
  sessionId: 'a',
  title: undefined,
  tokens: 900,
  messages: 5,
  lastTimestampMs: 0,
  projectId: 'p',
  agent: 'claude',
};

test('keeps the full title of a long one in a title', () => {
  const title = 'a very long session title '
    .repeat(20)
    .trim();
  const sessions = [{
    ...session,
    title,
  }];

  render(
    <TopSessions
      usageRecorded
      sessions={sessions}
      onOpenSession={vi.fn()}
    />,
  );

  const label = screen.getByTitle(title);
  expect(label.textContent).toBe(title);
  const turns = screen.getByText('5 turns');
  expect(turns).toBeDefined();
  const tokens = screen.getByText('900');
  expect(tokens).toBeDefined();
});

test('opens a ranked session and falls back to its id', async () => {
  const onOpenSession = vi.fn();

  const sessions = [session];

  render(
    <TopSessions
      usageRecorded
      sessions={sessions}
      onOpenSession={onOpenSession}
    />,
  );

  await userEvent.click(screen.getByRole('button', { name: /a/u }));

  expect(onOpenSession).toHaveBeenCalledWith(session);
});
