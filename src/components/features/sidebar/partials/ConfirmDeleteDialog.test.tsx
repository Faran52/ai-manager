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

test('mounts closed without a dialog', () => {
  const onConfirm = vi.fn();

  render(
    <ConfirmDeleteDialog
      sessions={[]}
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
      busy={false}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const importantText = screen.getByText(/Important/u);
  expect(importantText).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
  expect(onConfirm).toHaveBeenCalledWith([SESSION]);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalled();

  rerender(
    <ConfirmDeleteDialog
      sessions={[]}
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
        busy={false}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    const label = item.summary ?? item.preview ?? item.actualSessionId;

    const text = screen.getByText(`“${label}” will be permanently deleted.`);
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
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const shown = screen.getByText(/will be permanently deleted/u).textContent;

  expect(shown.length).toBeLessThan(140);
  expect(shown).not.toContain('\n');
  expect(shown).toContain('…');
});

test('states that deletion is irreversible', () => {
  const sessions = [SESSION];

  render(
    <ConfirmDeleteDialog
      sessions={sessions}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const cannotBeUndoneText = screen.getByText(/cannot be undone\. If an agent is still running/u);
  expect(cannotBeUndoneText).toBeDefined();
});

test('confirms deletion for multiple selected sessions', async () => {
  const onConfirm = vi.fn();

  const sessions = [SESSION, {
    ...SESSION,
    id: 'two',
    filePath: '/two.jsonl',
  }];

  render(
    <ConfirmDeleteDialog
      sessions={sessions}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );

  const deleteSessionsPermanentlyHeading = screen.getByRole('heading', { name: 'Delete 2 sessions permanently?' });
  expect(deleteSessionsPermanentlyHeading).toBeDefined();
  const selectedSessionsWillText = screen.getByText('2 selected sessions will be permanently deleted.');
  expect(selectedSessionsWillText).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Delete 2 permanently' }));
  expect(onConfirm).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 's' })]));
});
