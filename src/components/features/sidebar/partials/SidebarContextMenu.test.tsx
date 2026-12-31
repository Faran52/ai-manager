import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';

import { installBindings } from '@mocks/desktopBindings';
import { chooseRow } from '@mocks/menu';
import { fixtureRow } from '@mocks/sessionRowFixtures';

import { SidebarContextMenu } from './SidebarContextMenu';

import type { ProjectSummary, SessionSummary } from '@services/history/historyService';
import type { ComponentProps } from 'react';
import type { SessionRow } from '../utils/sessionThreadUtils';

type Props = ComponentProps<typeof SidebarContextMenu>;

const PROJECT: ProjectSummary = {
  agent: 'claude',
  id: 'p',
  name: 'Project',
  sessionCount: 1,
  messageCount: 2,
  lastActivityMs: 0,
};

const SESSION: SessionSummary = {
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

const openOn = async (target: Props['target'], given: Partial<Props> = {}): Promise<HTMLElement> => {
  render(
    <SidebarContextMenu
      target={target}
      onCopied={vi.fn()}
      onDeleteProject={vi.fn()}
      onRenameSession={vi.fn()}
      onSelectSession={vi.fn()}
      onDeleteSessions={vi.fn()}
      {...given}
    >
      <button type="button" data-menu-row>row</button>
      <span>space</span>
    </SidebarContextMenu>,
  );

  fireEvent.contextMenu(screen.getByText('row'));
  const menu = await screen.findByRole('menu');

  return menu;
};

const labels = (): readonly (string | null)[] => {
  return screen.getAllByRole('menuitem')
    .map((row) => {
      return row.textContent;
    });
};

const onProject = (project: ProjectSummary): Props['target'] => {
  const target = {
    kind: 'project',
    project,
    deletion: {
      name: project.name,
      path: project.actualPath,
      projects: [project],
      everything: true,
    },
  } as const;
  return target;
};

const rowOf = (session: SessionSummary): SessionRow => {
  return fixtureRow('row', { session });
};

const onSession = (session: SessionSummary): Props['target'] => {
  const target = {
    kind: 'session',
    row: rowOf(session),
  } as const;
  return target;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

test('is named for a project, headed by it, and leaves out what needs a path', async () => {
  const menu = await openOn(onProject(PROJECT));
  const name = menu.getAttribute('aria-label');
  const rows = labels();

  expect(name).toBe('Project actions');
  expect(menu.textContent).toContain('Project');
  expect(rows).toEqual(['Copy project ID', 'Delete project chats']);
});

test('copies the resume command of a session', async () => {
  const writeText = vi.fn();

  vi.stubGlobal('navigator', {
    platform: '',
    userAgent: '',
    clipboard: { writeText },
  });

  await openOn(onSession(SESSION));
  await chooseRow('Copy resume command');

  expect(writeText).toHaveBeenCalledWith("codex resume 'thread'");
});

test('hands the session over to be renamed', async () => {
  const onRenameSession = vi.fn();

  await openOn(onSession(SESSION), { onRenameSession });
  await chooseRow('Rename chat in Codex CLI');

  expect(onRenameSession).toHaveBeenCalledWith(SESSION);
});

test('hands the session over to be deleted', async () => {
  const onDeleteSessions = vi.fn();

  await openOn(onSession(SESSION), { onDeleteSessions });
  await chooseRow('Delete chat');

  expect(onDeleteSessions).toHaveBeenCalledWith([SESSION]);
});

test('starts picking from the row', async () => {
  const onSelectSession = vi.fn();

  await openOn(onSession(SESSION), { onSelectSession });
  await chooseRow('Select');

  expect(onSelectSession).toHaveBeenCalledWith(rowOf(SESSION));
});

test('names the profile a session came from in the rename action', async () => {
  const session: SessionSummary = {
    ...SESSION,
    agent: 'claude',
    profile: 'Personal',
  };
  await openOn(onSession(session));
  const rows = labels();

  expect(rows).toContain('Rename chat in Claude Code Personal');
});

test('offers neither rename nor resume where the agent has no such command', async () => {
  const session: SessionSummary = {
    ...SESSION,
    agent: 'pi',
  };
  await openOn(onSession(session));
  const rows = labels();

  expect(rows).toEqual([
    'Select',
    'Copy chat ID',
    'Copy chat file path',
    'Delete chat',
  ]);
});

test.each([
  ['MacIntel', 'Reveal in Finder'],
  ['Win32', 'Show in File Explorer'],
  ['Linux x86_64', 'Show in File Manager'],
])('on %s it reads %s, and shows the folder', async (platform, name) => {
  const revealInFolder = vi.fn();
  installBindings({ revealInFolder });

  vi.stubGlobal('navigator', {
    platform,
    userAgent: '',
  });

  const project: ProjectSummary = {
    ...PROJECT,
    actualPath: '/repo',
  };
  await openOn(onProject(project));
  await chooseRow(name);

  expect(revealInFolder).toHaveBeenCalledWith('/repo');
});

test('has no menu in the space around the rows', async () => {
  await openOn(onProject(PROJECT));
  await userEvent.keyboard('{Escape}');

  await waitFor(() => {
    const open = screen.queryByRole('menu');
    expect(open).toBeNull();
  });

  const reached = fireEvent.contextMenu(screen.getByText('space'));
  const none = screen.queryByRole('menu');

  expect(reached).toBe(false);
  expect(none).toBeNull();
});
