import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

import { ConfirmDeleteProjectDialog } from './ConfirmDeleteProjectDialog';

import type { ProjectSummary } from '@services/history/historyService';

const PROJECT: ProjectSummary = {
  agent: 'claude',
  id: 'p',
  name: 'Important',
  sessionCount: 3,
  messageCount: 8,
  lastActivityMs: 0,
};

test('mounts closed without a dialog', () => {
  const onConfirm = vi.fn();

  render(
    <ConfirmDeleteProjectDialog
      project={null}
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

test('names the profile the project came from', () => {
  const project = {
    ...PROJECT,
    profile: 'Personal',
  };

  render(
    <ConfirmDeleteProjectDialog
      project={project}
      busy={false}
      onClose={vi.fn()}
      onConfirm={vi.fn()}
    />,
  );

  const everythingClaudeCodeText = screen.getByText(/Everything Claude Code Personal has stored for/u);
  expect(everythingClaudeCodeText).toBeDefined();
});

test('confirms permanent project history deletion and preserves source wording', async () => {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const { rerender } = render(
    <ConfirmDeleteProjectDialog
      project={PROJECT}
      busy={false}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const storedSessionsText = screen.getByText(/3 stored sessions/u);
  expect(storedSessionsText).toBeDefined();
  const cannotBeUndoneText = screen.getByText(/cannot be undone\. If an agent is still running/u);
  expect(cannotBeUndoneText).toBeDefined();
  const sourceProjectFolderText = screen.getByText(/source project folder on disk is untouched/u);
  expect(sourceProjectFolderText).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));
  expect(onConfirm).toHaveBeenCalledWith(PROJECT);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalled();

  rerender(
    <ConfirmDeleteProjectDialog
      project={PROJECT}
      busy
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const attribute = screen.getByRole('button', { name: 'Deleting…' }).getAttribute('aria-busy');
  expect(attribute).toBe('true');

  rerender(
    <ConfirmDeleteProjectDialog
      project={null}
      busy
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );

  const dialog = screen.getByRole('alertdialog');
  expect(dialog).toBeDefined();
  const secondStoredSessionsText = screen.getByText(/3 stored sessions/u);
  expect(secondStoredSessionsText).toBeDefined();

  await waitFor(() => {
    const dialogDialog = screen.queryByRole('alertdialog');
    expect(dialogDialog).toBeNull();
  });
});
