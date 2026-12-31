import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { ConfirmDeleteDialog } from './ConfirmDeleteDialog';

import type { SessionSummary } from '@services/history/historyService';
import type { ReactElement } from 'react';

const SESSION: SessionSummary = {
  agent: 'claude',
  actualSessionId: 's',
  id: 's',
  filePath: '/s.jsonl',
  projectId: 'p',
  title: 'Important',
  messageCount: 1,
  firstTimestampMs: 0,
  lastTimestampMs: 0,
  modifiedMs: 0,
  sizeBytes: 1,
};

const NOW = Date.UTC(2026, 0, 3);

test('mounts closed without a dialog', () => {
  const onConfirm = vi.fn();

  render(
    <ConfirmDeleteDialog
      sessions={[]}
      nowMs={NOW}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );

  const dialog = screen.queryByRole('alertdialog');
  expect(dialog).toBeNull();

  const hiddenButtons = screen.getAllByRole('button', { hidden: true });

  hiddenButtons
    .forEach((button) => {
      fireEvent.click(button);
    });

  expect(onConfirm).not.toHaveBeenCalled();
});

test('confirms permanent deletion and keeps the last target through the exit', async () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const sessions = [SESSION];
  const { rerender } = render(
    <ConfirmDeleteDialog
      sessions={sessions}
      nowMs={NOW}
      busy={false}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const importantText = screen.getByText(/Important/u);
  expect(importantText).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(onConfirm).toHaveBeenCalledWith([SESSION]);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalled();

  rerender(
    <ConfirmDeleteDialog
      sessions={[]}
      nowMs={NOW}
      busy
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const dialog = screen.getByRole('alertdialog');
  expect(dialog).toBeDefined();
  const secondImportantText = screen.getByText(/Important/u);
  expect(secondImportantText).toBeDefined();

  await waitFor(() => {
    const dialogDialog = screen.queryByRole('alertdialog');
    expect(dialogDialog).toBeNull();
  });
});

test('uses every non-title session label fallback', () => {
  const base = SESSION;
  const cases = [
    {
      ...base,
      title: undefined,
      summary: 'Summary',
    },
    {
      ...base,
      title: undefined,
      preview: 'Preview',
    },
    {
      ...base,
      title: undefined,
    },
  ];

  for (const item of cases) {
    const sessions = [item];
    const view = render(
      <ConfirmDeleteDialog
        sessions={sessions}
        nowMs={NOW}
        busy={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    const label = item.summary ?? item.preview ?? item.actualSessionId;

    const text = screen.getByText(label);
    expect(text).toBeDefined();
    view.unmount();
  }
});

test('keeps an oversized title readable in the confirmation', () => {
  const sprawling = `<environment_context>\n<cwd>/Users/a/Projects/app</cwd>\n${'<root>/x</root>'.repeat(200)}`;

  const sessions = [{
    ...SESSION,
    title: sprawling,
  }];

  render(
    <ConfirmDeleteDialog
      sessions={sessions}
      nowMs={NOW}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const shown = screen.getByRole('listitem').textContent;

  expect(shown.length).toBeLessThan(140);
  expect(shown).not.toContain('\n');
  expect(shown).toContain('…');
});

test('says there is no way back, and warns only about a chat used just now', () => {
  const sessions = [SESSION];

  const dialog = (nowMs: number): ReactElement => {
    return (
      <ConfirmDeleteDialog
        sessions={sessions}
        nowMs={nowMs}
        busy={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );
  };

  const { rerender } = render(dialog(SESSION.lastTimestampMs + 60_000));

  const finalText = screen.getByText('This can\'t be undone.');
  const warning = screen.getByText(/“Important” was used in the last few minutes/u);
  expect(finalText).toBeDefined();
  expect(warning).toBeDefined();

  rerender(dialog(SESSION.lastTimestampMs + 600_000));
  const calm = screen.queryByText(/used in the last few minutes/u);
  expect(calm).toBeNull();
});

test('counts chats, not files, and lists the first four', async () => {
  const onConfirm = vi.fn();
  const sessions = [
    'a',
    'a-part',
    'b',
    'c',
    'd',
    'e',
  ]
    .map((id) => {
      const entry: SessionSummary = {
        ...SESSION,
        id,
        title: `Chat ${id}`,
        filePath: `/${id}.jsonl`,
        rootUuid: id.slice(0, 1),
      };
      return entry;
    });

  render(
    <ConfirmDeleteDialog
      sessions={sessions}
      nowMs={NOW}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );

  const heading = screen.getByRole('heading', { name: 'Delete 5 chats?' });
  const rows = screen.getAllByRole('listitem');
  expect(heading).toBeDefined();
  expect(rows).toHaveLength(5);
  expect(rows[4]?.textContent).toBe('and 1 more');

  await userEvent.click(screen.getByRole('button', { name: 'Delete 5' }));
  expect(onConfirm).toHaveBeenCalledWith(sessions);
});
