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

import { ConfirmDeleteProjectDialog } from './ConfirmDeleteProjectDialog';

import type { ProjectSummary } from '@services/history/historyService';
import type { ComponentProps } from 'react';
import type { ProjectDeletion } from '../utils/projectDeletionUtils';

const CLAUDE: ProjectSummary = {
  agent: 'claude',
  id: 'p',
  name: 'Important',
  sessionCount: 3,
  messageCount: 8,
  lastActivityMs: 0,
  profile: 'Personal',
};

const CODEX: ProjectSummary = {
  ...CLAUDE,
  agent: 'codex',
  sessionCount: 2,
  profile: undefined,
};

const DELETION: ProjectDeletion = {
  name: 'Important',
  path: '/repo/important',
  projects: [CLAUDE, CODEX],
  everything: true,
};

const HOUR_MS = 3_600_000;

const dialogFor = (overrides: Partial<ComponentProps<typeof ConfirmDeleteProjectDialog>> = {}) => {
  return (
    <ConfirmDeleteProjectDialog
      deletion={DELETION}
      nowMs={HOUR_MS}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
      {...overrides}
    />
  );
};

test('mounts closed without a dialog', () => {
  const onConfirm = vi.fn();

  render(dialogFor({
    deletion: null,
    onConfirm,
  }));

  const dialog = screen.queryByRole('alertdialog');
  expect(dialog).toBeNull();

  screen.getAllByRole('button', { hidden: true })
    .forEach((button) => {
      fireEvent.click(button);
    });

  expect(onConfirm).not.toHaveBeenCalled();
});

test('says what goes, from which agents, and what stays', async () => {
  const onConfirm = vi.fn();
  render(dialogFor({ onConfirm }));

  const lines = [
    'Delete all chats of Important?',
    "This can't be undone.",
    '5 chats',
    'Claude Code Personal 3',
    'Codex CLI 2',
    'Saved memories and cached tool results for this project',
    'Your code in /repo/important stays as it is',
  ];

  for (const text of lines) {
    const line = screen.getByText(text);
    expect(line).toBeDefined();
  }

  const warning = screen.queryByText(/used in the last few minutes/u);
  expect(warning).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Delete 5 chats' }));
  expect(onConfirm).toHaveBeenCalledWith(DELETION);
});

test('counts the chats when only some of them go, and names no memory it leaves', () => {
  render(dialogFor({
    deletion: {
      ...DELETION,
      path: undefined,
      projects: [CODEX],
      everything: false,
    },
  }));

  const title = screen.getByText('Delete 2 chats of Important?');
  expect(title).toBeDefined();
  const stays = screen.getByText('Your code stays as it is');
  expect(stays).toBeDefined();
  const memories = screen.queryByText(/Saved memories/u);
  expect(memories).toBeNull();
});

test('warns when an agent worked there a moment ago', () => {
  render(dialogFor({ nowMs: 1_000 }));

  const warning = screen.getByText(/“Important” was used in the last few minutes/u);
  expect(warning).toBeDefined();
});

test('keeps its text while it closes', async () => {
  const onClose = vi.fn();
  const { rerender } = render(dialogFor({ onClose }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalled();

  rerender(dialogFor({ busy: true }));
  const busy = screen.getByRole('button', { name: 'Deleting…' }).getAttribute('aria-busy');
  expect(busy).toBe('true');

  rerender(dialogFor({ deletion: null }));
  const title = screen.getByText('Delete all chats of Important?');
  expect(title).toBeDefined();

  await waitFor(() => {
    const dialog = screen.queryByRole('alertdialog');
    expect(dialog).toBeNull();
  });
});
