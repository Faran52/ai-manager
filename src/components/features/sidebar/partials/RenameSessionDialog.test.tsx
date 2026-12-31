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

import { RenameSessionDialog } from './RenameSessionDialog';

import type { SessionSummary } from '@services/history/historyService';

const session = (agent: 'claude' | 'codex'): SessionSummary => {
  const sessionSummary: SessionSummary = {
    agent,
    actualSessionId: 's',
    id: 's',
    filePath: '/s.jsonl',
    projectId: 'p',
    title: 'Old',
    messageCount: 1,
    firstTimestampMs: 0,
    lastTimestampMs: 0,
    modifiedMs: 0,
    sizeBytes: 1,
  };
  return sessionSummary;
};

test('submits a new native Claude title', async () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();

  render(
    <RenameSessionDialog
      open
      session={session('claude')}
      busy={false}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const renameInClaudeText = screen.getByText('Rename in Claude Code');
  expect(renameInClaudeText).toBeDefined();
  await userEvent.clear(screen.getByLabelText('Session title'));
  const renameButton = screen.queryByRole('button', { name: 'Rename' });
  expect(renameButton).toBeNull();
  await userEvent.type(screen.getByLabelText('Session title'), 'New');
  await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
  expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ agent: 'claude' }), 'New');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalled();
});

test('names the profile the session came from', () => {
  const secondSession = {
    ...session('claude'),
    profile: 'Personal',
  };

  render(
    <RenameSessionDialog
      open
      session={secondSession}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const renameInClaudeText = screen.getByText('Rename in Claude Code Personal');
  expect(renameInClaudeText).toBeDefined();
});

test('mounts closed without a dialog', () => {
  render(
    <RenameSessionDialog
      open={false}
      session={null}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const dialog = screen.queryByRole('dialog');
  expect(dialog).toBeNull();
});

test('labels Codex native rename and its busy state', () => {
  const onConfirm = vi.fn();

  render(
    <RenameSessionDialog
      open
      session={session('codex')}
      busy
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );

  const renameInCodexText = screen.getByText('Rename in Codex CLI');
  expect(renameInCodexText).toBeDefined();
  const attribute = screen.getByRole('button', { name: 'Renaming…' }).getAttribute('aria-busy');
  expect(attribute).toBe('true');

  fireEvent.submit(screen.getByRole('button', { name: 'Renaming…' }).closest('form') ?? document.body);
  expect(onConfirm).not.toHaveBeenCalled();
});

test('keeps the edited session through the exit animation', async () => {
  const { rerender } = render(
    <RenameSessionDialog
      open
      session={session('claude')}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
  await userEvent.clear(screen.getByLabelText('Session title'));
  await userEvent.type(screen.getByLabelText('Session title'), 'Typed');

  rerender(
    <RenameSessionDialog
      open={false}
      session={null}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const dialog = screen.getByRole('dialog');
  expect(dialog).toBeDefined();
  const renameInClaudeText = screen.getByText('Rename in Claude Code');
  expect(renameInClaudeText).toBeDefined();
  const typedText = screen.getByDisplayValue('Typed');
  expect(typedText).toBeDefined();

  await waitFor(() => {
    const dialogDialog = screen.queryByRole('dialog');
    expect(dialogDialog).toBeNull();
  });
});

test('reseeds the field when a different session is renamed', () => {
  const first: SessionSummary = {
    ...session('claude'),
    id: 'one',
    title: 'First',
  };
  const second: SessionSummary = {
    ...session('claude'),
    id: 'two',
    title: 'Second',
  };
  const { rerender } = render(
    <RenameSessionDialog
      open
      session={first}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );
  const firstText = screen.getByDisplayValue('First');
  expect(firstText).toBeDefined();

  rerender(
    <RenameSessionDialog
      open
      session={second}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const secondText = screen.getByDisplayValue('Second');
  expect(secondText).toBeDefined();
});

test('uses summary, preview, and empty title fallbacks without submitting blanks', () => {
  const onConfirm = vi.fn();
  const base = session('claude');
  const summarySession = {
    ...base,
    title: undefined,
    summary: 'Summary title',
  };
  const first = render(
    <RenameSessionDialog
      open
      session={summarySession}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );
  const summaryTitleText = screen.getByDisplayValue('Summary title');
  expect(summaryTitleText).toBeDefined();
  first.unmount();

  const previewSession = {
    ...base,
    title: undefined,
    preview: 'Preview title',
  };
  const second = render(
    <RenameSessionDialog
      open
      session={previewSession}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );
  const previewTitleText = screen.getByDisplayValue('Preview title');
  expect(previewTitleText).toBeDefined();
  second.unmount();

  const untitled = {
    ...base,
    title: undefined,
  };

  render(
    <RenameSessionDialog
      open
      session={untitled}
      busy={false}
      onClose={vi.fn()}
      onConfirm={onConfirm}
    />,
  );

  fireEvent.submit(screen.getByRole('button', { name: 'Cancel' }).closest('form') ?? document.body);
  expect(onConfirm).not.toHaveBeenCalled();
});
