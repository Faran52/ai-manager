import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';

import { SidebarContextMenu } from './SidebarContextMenu';

import type { SessionSummary } from '@services/history/historyService';
import type { ComponentProps } from 'react';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('renders the project actions', () => {
  const props = {
    position: {
      x: 0,
      y: 0,
    },
    onClose: vi.fn(),
    onCopied: vi.fn(),
    onDeleteProject: vi.fn(),
    onRenameSession: vi.fn(),
    onDeleteSession: vi.fn(),
  };

  const target: ComponentProps<typeof SidebarContextMenu>['target'] = {
    kind: 'project',
    project: {
      agent: 'claude',
      id: 'p',
      name: 'Project',
      sessionCount: 1,
      messageCount: 2,
      lastActivityMs: 0,
    },
  };

  render(
    <SidebarContextMenu
      target={target}
      {...props}
    />,
  );

  const projectActionsMenu = screen.getByRole('menu', { name: 'Project actions' });
  expect(projectActionsMenu).toBeDefined();
  const copyProjectIdMenuitem = screen.getByRole('menuitem', { name: 'Copy project ID' });
  expect(copyProjectIdMenuitem).toBeDefined();
  const deleteProjectHistoryMenuitem = screen.getByRole('menuitem', { name: 'Delete project history' });
  expect(deleteProjectHistoryMenuitem).toBeDefined();
});

test('runs Codex resume, rename, and delete actions', async () => {
  const writeText = vi.fn();
  const onRenameSession = vi.fn();
  const onDeleteSession = vi.fn();
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const target: SessionSummary = {
    agent: 'codex',
    actualSessionId: 'thread',
    id: '/rollout.jsonl',
    filePath: '/rollout.jsonl',
    projectId: '/repo',
    messageCount: 1,
    firstTimestampMs: 0,
    lastTimestampMs: 0,
    modifiedMs: 0,
    sizeBytes: 1,
  };
  const secondTarget: ComponentProps<typeof SidebarContextMenu>['target'] = {
    kind: 'session',
    session: target,
  };
  const position: ComponentProps<typeof SidebarContextMenu>['position'] = {
    x: 0,
    y: 0,
  };
  const { rerender } = render(
    <SidebarContextMenu
      target={secondTarget}
      position={position}
      onClose={vi.fn()}
      onCopied={vi.fn()}
      onDeleteProject={vi.fn()}
      onRenameSession={onRenameSession}
      onDeleteSession={onDeleteSession}
    />,
  );

  await userEvent.click(screen.getByText('Copy resume command'));
  expect(writeText).toHaveBeenCalledWith("codex resume 'thread'");

  const thirdTarget: ComponentProps<typeof SidebarContextMenu>['target'] = {
    kind: 'session',
    session: target,
  };
  const secondPosition: ComponentProps<typeof SidebarContextMenu>['position'] = {
    x: 0,
    y: 0,
  };

  rerender(
    <SidebarContextMenu
      target={thirdTarget}
      position={secondPosition}
      onClose={vi.fn()}
      onCopied={vi.fn()}
      onDeleteProject={vi.fn()}
      onRenameSession={onRenameSession}
      onDeleteSession={onDeleteSession}
    />,
  );

  await userEvent.click(screen.getByText('Rename session in Codex CLI'));
  expect(onRenameSession).toHaveBeenCalledWith(target);

  const fourthTarget: ComponentProps<typeof SidebarContextMenu>['target'] = {
    kind: 'session',
    session: target,
  };
  const thirdPosition: ComponentProps<typeof SidebarContextMenu>['position'] = {
    x: 0,
    y: 0,
  };

  rerender(
    <SidebarContextMenu
      target={fourthTarget}
      position={thirdPosition}
      onClose={vi.fn()}
      onCopied={vi.fn()}
      onDeleteProject={vi.fn()}
      onRenameSession={onRenameSession}
      onDeleteSession={onDeleteSession}
    />,
  );

  await userEvent.click(screen.getByText('Delete session'));
  expect(onDeleteSession).toHaveBeenCalledWith(target);
});

test('names the profile a session came from in the rename action', () => {
  const target: SessionSummary = {
    agent: 'claude',
    actualSessionId: 'thread',
    id: '/s.jsonl',
    filePath: '/s.jsonl',
    projectId: '/repo',
    messageCount: 1,
    firstTimestampMs: 0,
    lastTimestampMs: 0,
    modifiedMs: 0,
    sizeBytes: 1,
    profile: 'Personal',
  };

  const secondTarget: ComponentProps<typeof SidebarContextMenu>['target'] = {
    kind: 'session',
    session: target,
  };
  const position: ComponentProps<typeof SidebarContextMenu>['position'] = {
    x: 0,
    y: 0,
  };

  render(
    <SidebarContextMenu
      target={secondTarget}
      position={position}
      onClose={vi.fn()}
      onCopied={vi.fn()}
      onDeleteProject={vi.fn()}
      onRenameSession={vi.fn()}
      onDeleteSession={vi.fn()}
    />,
  );

  const renameSessionInText = screen.getByText('Rename session in Claude Code Personal');
  expect(renameSessionInText).toBeDefined();
});

test('offers neither rename nor resume where the agent has no such command', () => {
  const target: ComponentProps<typeof SidebarContextMenu>['target'] = {
    kind: 'session',
    session: {
      agent: 'pi',
      actualSessionId: 'chat',
      id: 'chat',
      filePath: '/chat.json',
      projectId: '/repo',
      messageCount: 1,
      firstTimestampMs: 0,
      lastTimestampMs: 0,
      modifiedMs: 0,
      sizeBytes: 1,
    },
  };
  const position: ComponentProps<typeof SidebarContextMenu>['position'] = {
    x: 0,
    y: 0,
  };

  render(
    <SidebarContextMenu
      target={target}
      position={position}
      onClose={vi.fn()}
      onCopied={vi.fn()}
      onDeleteProject={vi.fn()}
      onRenameSession={vi.fn()}
      onDeleteSession={vi.fn()}
    />,
  );

  const renameSessionInText = screen.queryByText(/Rename session in/u);
  expect(renameSessionInText).toBeNull();
  const deleteSessionText = screen.getByText('Delete session');
  expect(deleteSessionText).toBeDefined();
  const copyResumeCommandText = screen.queryByText('Copy resume command');
  expect(copyResumeCommandText).toBeNull();
});

test('offers reveal only in the desktop shell, named for the platform', async () => {
  const revealInFolder = vi.fn();
  const onClose = vi.fn();
  const held = navigator.platform;

  const pretend = (value: string): void => {
    Object.defineProperty(navigator, 'platform', {
      value,
      configurable: true,
    });
  };

  const props = {
    position: {
      x: 0,
      y: 0,
    },
    onClose,
    onCopied: vi.fn(),
    onDeleteProject: vi.fn(),
    onRenameSession: vi.fn(),
    onDeleteSession: vi.fn(),
  };
  const target = {
    kind: 'project',
    project: {
      agent: 'claude',
      id: '/repo',
      name: 'Repo',
      actualPath: '/repo',
      sessionCount: 1,
      messageCount: 2,
      lastActivityMs: 0,
    },
  } as const;

  const { rerender } = render(<SidebarContextMenu target={target} {...props} />);

  const revealShowInText = screen.queryByText(/Reveal|Show in/u);
  expect(revealShowInText).toBeNull();

  pretend('MacIntel');
  vi.stubGlobal('bindings', { revealInFolder });
  rerender(<SidebarContextMenu target={target} {...props} />);

  await userEvent.click(screen.getByRole('menuitem', { name: 'Reveal in Finder' }));

  expect(revealInFolder).toHaveBeenCalledWith('/repo');
  expect(onClose).toHaveBeenCalled();

  pretend('Win32');
  rerender(<SidebarContextMenu target={target} {...props} />);
  const showInFileMenuitem = screen.getByRole('menuitem', { name: 'Show in File Explorer' });
  expect(showInFileMenuitem).toBeDefined();

  pretend('Linux x86_64');
  rerender(<SidebarContextMenu target={target} {...props} />);
  const menuitemShowInFileMenuitem = screen.getByRole('menuitem', { name: 'Show in File Manager' });
  expect(menuitemShowInFileMenuitem).toBeDefined();

  pretend(held);
});
