import { ToastProvider } from '@burni-ui/react';
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  projectsDrawerStorageKey,
  projectsPaneStorageKey,
  sessionsListStorageKey,
} from '@config/storageKeys';

import { failWith, stubRequests } from '@mocks/desktopBindings';
import { chooseRow } from '@mocks/menu';

import { usePaneLayout } from '../pane-layout';

import { useChatRequests } from './hooks/useChatRequests';
import {
  type SidebarMutations,
  SidebarPane,
  type SidebarPaneProps,
} from './SidebarPane';

import type { ProjectSummary, SessionSummary } from '@services/history/historyService';
import type {
  ComponentProps,
  FC,
  ReactElement,
} from 'react';
import type { ProjectScope } from './partials';

interface OpenChatProps {
  // The chat on show asks for its own new name from outside the pane.
  readonly openChat?: SessionSummary;
}

type PaneProps = Omit<SidebarPaneProps, 'layout'
  | 'scope'
  | 'mutations'
  | 'requests'>
  & ProjectScope & SidebarMutations & OpenChatProps;

const render = (ui: ReactElement): ReturnType<typeof rtlRender> => {
  return rtlRender(<ToastProvider>{ui}</ToastProvider>);
};

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const Pane: FC<PaneProps> = ({
  selectedProject,
  wholeMachine,
  reportScope,
  onSelectProject,
  onSelectAllProjects,
  onSelectReportAgent,
  onDeleteProject,
  onRenameSession,
  onDeleteSessions,
  openChat,
  ...rest
}) => {
  const scope: ProjectScope = {
    selectedProject,
    wholeMachine,
    reportScope,
    onSelectProject,
    onSelectAllProjects,
    onSelectReportAgent,
  };
  const layout = usePaneLayout({
    showsChats: true,
    chatOpen: false,
  });
  const requests = useChatRequests();
  const mutations: SidebarMutations = {
    onDeleteProject,
    onRenameSession,
    onDeleteSessions,
  };

  return (
    <>
      <SidebarPane
        {...rest}
        layout={layout}
        scope={scope}
        mutations={mutations}
        requests={requests}
      />
      {openChat != null && (
        <button
          type="button"
          onClick={() => {
            requests.onRename(openChat);
          }}
        >
          Name the open chat
        </button>
      )}
    </>
  );
};

const project = (id: string, name: string): ProjectSummary => {
  const projectSummary: ProjectSummary = {
    agent: 'claude',
    id,
    name,
    sessionCount: 2,
    messageCount: 5,
    lastActivityMs: Date.UTC(2026, 0, 1),
  };
  return projectSummary;
};

const session = (id: string, title: string, projectId = 'p'): SessionSummary => {
  const sessionSummary: SessionSummary = {
    agent: 'claude',
    actualSessionId: id,
    id,
    filePath: `/r/${id}.jsonl`,
    projectId,
    title,
    messageCount: 4,
    firstTimestampMs: 0,
    lastTimestampMs: Date.UTC(2026, 0, 2),
    modifiedMs: 0,
    sizeBytes: 8,
  };
  return sessionSummary;
};

const base = {
  wholeMachine: false,
  onSelectAllProjects: () => {
    return undefined;
  },
  reportScope: null,
  onSelectReportAgent: () => {
    return undefined;
  },
  projectNames: new Map<string, string>(),
  projectsStatus: 'ready',
  sessionsStatus: 'ready',
  selectedProject: project('p', 'selected'),
  selectedFilePath: null,
  nowMs: Date.UTC(2026, 0, 3),
  onSelectSession: () => {
    return undefined;
  },
  onSelectProject: () => {
    return undefined;
  },
  onDeleteProject: () => {
    return Promise.resolve();
  },
  onRenameSession: () => {
    return Promise.resolve();
  },
  onDeleteSessions: () => {
    return Promise.resolve([]);
  },
} satisfies Omit<PaneProps, 'projects' | 'sessions'>;

const openProject = async (name: string, agent = 'Claude Code'): Promise<void> => {
  const label = screen.getByText(name);

  await userEvent.click(label);

  // A folder with one agent lists none: the click on its name opened it.
  const item = label.closest('li');
  const branch = item == null ? null : within(item).queryByText(agent);

  if (branch != null) {
    await userEvent.click(branch);
  }
};

describe('SidebarPane', () => {
  test('asks for every project at once from the pinned card', async () => {
    const onSelectAllProjects = vi.fn();

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'selected')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
        onSelectAllProjects={onSelectAllProjects}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: /All projects/u }));

    expect(onSelectAllProjects).toHaveBeenCalledTimes(1);
  });

  test('restores and resizes the project drawer', async () => {
    localStorage.setItem(projectsPaneStorageKey, '999');

    render(
      <Pane
        {...base}
        projects={[]}
        sessions={[]}
      />,
    );

    const divider = screen.getByRole('separator', { name: 'Resize projects' });

    const attribute = divider.getAttribute('aria-valuenow');
    expect(attribute).toBe('480');
    divider.focus();
    await userEvent.keyboard('{ArrowLeft}');

    const ariaValuenowAttribute = divider.getAttribute('aria-valuenow');
    expect(ariaValuenowAttribute).toBe('456');

    await waitFor(() => {
      const stored = localStorage.getItem(projectsPaneStorageKey);
      expect(stored).toBe('456');
    });
  });

  test('lists projects and sessions with selection callbacks', async () => {
    const onSelectSession = vi.fn();

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [{
      ...session('a', 'Login fix'),
      messageCount: 1,
    }];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        onSelectSession={onSelectSession}
      />,
    );

    await openProject('webapp');
    await userEvent.click(screen.getByText('Login fix'));

    expect(onSelectSession).toHaveBeenCalledWith(expect.objectContaining({ filePath: '/r/a.jsonl' }));
  });

  test('filters projects and sessions independently', async () => {
    const selected = project('p1', 'webapp');

    const projects: ComponentProps<typeof Pane>['projects'] = [selected, project('p2', 'cli-tool')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      session('a', 'Login fix', 'p1'),
      session('b', 'Deploy pipeline', 'p2'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await userEvent.type(screen.getByLabelText('Filter projects'), 'cli');

    const webappText = screen.queryByText('webapp');
    expect(webappText).toBeNull();
    const cliToolText = screen.getByText('cli-tool');
    expect(cliToolText).toBeDefined();
    const loginFixText = screen.getByText('Login fix');
    expect(loginFixText).toBeDefined();

    await userEvent.type(screen.getByLabelText('Filter chats'), 'deploy');

    const deployPipelineText = screen.getByText('Deploy pipeline');
    expect(deployPipelineText).toBeDefined();
    const secondLoginFixText = screen.queryByText('Login fix');
    expect(secondLoginFixText).toBeNull();

    await userEvent.clear(screen.getByLabelText('Filter chats'));
    await userEvent.type(screen.getByLabelText('Filter chats'), 'missing');
    const noSessionsMatchText = screen.getByText('No chats match');
    expect(noSessionsMatchText).toBeDefined();
  });

  test('shows a spinner while projects load', () => {
    render(
      <Pane
        {...base}
        projects={[]}
        projectsStatus="loading"
        sessions={[]}
      />,
    );

    const loadingStatus = screen.getByRole('status', { name: 'loading' });
    expect(loadingStatus).toBeDefined();
  });

  test('uses singular session counts and distinguishes empty session states', async () => {
    const selected = {
      ...project('p', 'webapp'),
      sessionCount: 1,
    };
    const projects: ComponentProps<typeof Pane>['projects'] = [selected];
    const { rerender } = render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
      />,
    );

    await openProject('webapp');
    expect(screen.getAllByText('1 chat').length).toBeGreaterThan(0);
    const noSessionsYetText = screen.getByText('No chats yet');
    expect(noSessionsYetText).toBeDefined();

    const secondProjects: ComponentProps<typeof Pane>['projects'] = [selected];

    rerender(
      <ToastProvider>
        <Pane
          {...base}
          projects={secondProjects}
          sessions={[]}
        />
      </ToastProvider>,
    );
  });
});

describe('SidebarPane selection highlighting', () => {
  test('marks the active session', async () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        selectedFilePath="/r/a.jsonl"
      />,
    );

    await openProject('webapp');
    const active = document.querySelectorAll('[data-session-item][aria-current="true"]');

    expect(active).toHaveLength(1);
  });
});

describe('SidebarPane haystack sources', () => {
  test('matches against summary and preview when the title is absent', async () => {
    const selected = project('p', 'webapp');
    const summaryOnly = {
      ...session('c', ''),
      title: undefined,
      summary: 'reticulating splines',
      preview: undefined,
    };
    const previewOnly = {
      ...session('d', ''),
      title: undefined,
      summary: undefined,
      preview: 'grid layouts',
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [selected];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [summaryOnly, previewOnly];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await userEvent.type(screen.getByLabelText('Filter chats'), 'splines');

    const reticulatingSplinesText = screen.getByText('reticulating splines');
    expect(reticulatingSplinesText).toBeDefined();
    const gridLayoutsText = screen.queryByText('grid layouts');
    expect(gridLayoutsText).toBeNull();
  });
});

describe('SidebarPane id fallback', () => {
  test('shows the raw id when a session carries no text fields', async () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [{
      ...session('bare', ''),
      title: undefined,
      summary: undefined,
      preview: undefined,
    }];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await openProject('webapp');
    const bareText = screen.getByText('bare');
    expect(bareText).toBeDefined();
  });
});

describe('SidebarPane context actions', () => {
  test('copies project and session details from right-click menus', async () => {
    const writeText = vi.fn();

    vi.stubGlobal('navigator', {
      platform: 'MacIntel',
      userAgent: '',
      clipboard: { writeText },
    });

    const projectWithPath = {
      ...project('p1', 'webapp'),
      actualPath: "/repo/team's-app",
    };
    const sessionWithPath = {
      ...session('a', 'Login fix', 'p1'),
      cwd: "/repo/team's-app",
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [projectWithPath, project('p2', 'pathless')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [sessionWithPath, session('b', 'No cwd', 'p2')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    fireEvent.contextMenu(screen.getByText('webapp'));
    await chooseRow('Copy project path');
    fireEvent.contextMenu(screen.getByText('webapp'));
    await chooseRow('Copy project ID');
    fireEvent.contextMenu(screen.getByText('pathless'));
    await screen.findByRole('menuitem', { name: 'Copy project ID' });
    const copyProjectPathText = screen.queryByText('Copy project path');
    expect(copyProjectPathText).toBeNull();
    await chooseRow('Copy project ID');

    await userEvent.click(screen.getByText('webapp'));
    fireEvent.contextMenu(screen.getByText('Login fix'));
    await chooseRow('Copy chat ID');
    fireEvent.contextMenu(screen.getByText('Login fix'));
    await chooseRow('Copy resume command');
    fireEvent.contextMenu(screen.getByText('Login fix'));
    await chooseRow('Copy chat file path');
    await userEvent.click(screen.getByText('pathless'));
    fireEvent.contextMenu(screen.getByText('No cwd'));
    await chooseRow('Copy resume command');

    expect(writeText).toHaveBeenNthCalledWith(1, "/repo/team's-app");
    expect(writeText).toHaveBeenNthCalledWith(2, 'p1');
    expect(writeText).toHaveBeenNthCalledWith(3, 'p2');
    expect(writeText).toHaveBeenNthCalledWith(4, 'a');
    expect(writeText).toHaveBeenNthCalledWith(5, "cd '/repo/team'\\''s-app' && claude --resume 'a'");
    expect(writeText).toHaveBeenNthCalledWith(6, '/r/a.jsonl');
    expect(writeText).toHaveBeenNthCalledWith(7, "claude --resume 'b'");
    expect(document.querySelector('[data-sidebar] > [role="status"]')?.textContent).toBe('Resume command copied');
  });

  test('does not announce a rejected clipboard write', async () => {
    vi.stubGlobal('navigator', {
      userAgent: '',
      clipboard: {
        writeText: vi.fn(() => {
          throw new Error('denied');
        }),
      },
    });

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p1', 'webapp')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
      />,
    );

    fireEvent.contextMenu(screen.getByText('webapp'));
    await chooseRow('Copy project ID');

    const srOnlyRole = document.querySelector('[data-sidebar] > [role="status"]');
    expect(srOnlyRole).toBeNull();
  });

  test('labels session menus from every title fallback', async () => {
    const summaryOnly = {
      ...session('summary', ''),
      title: undefined,
      summary: 'Summary only',
    };
    const previewOnly = {
      ...session('preview', ''),
      title: undefined,
      preview: 'Preview only',
    };
    const idOnly = {
      ...session('raw-id', ''),
      title: undefined,
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      summaryOnly,
      previewOnly,
      idOnly,
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await openProject('webapp');

    const items = [
      'Summary only',
      'Preview only',
      'raw-id',
    ];

    for (const label of items) {
      fireEvent.contextMenu(screen.getByRole('button', { name: new RegExp(label, 'u') }));
      const menu = await screen.findByRole('menu', { name: 'Chat actions' });
      expect(menu.textContent).toContain(label);

      await userEvent.keyboard('{Escape}');

      await waitFor(() => {
        const left = screen.queryByRole('menu');
        expect(left).toBeNull();
      });
    }
  });
});

describe('SidebarPane agent and mutation actions', () => {
  test('filters agents and confirms project history deletion', async () => {
    const onDeleteProject = vi.fn(() => {
      return Promise.resolve();
    });
    const codexProject: ProjectSummary = {
      ...project('codex', 'codex-app'),
      agent: 'codex',
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [project('claude', 'claude-app'), codexProject];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
        onDeleteProject={onDeleteProject}
      />,
    );

    const codexAppText = screen.getByText('codex-app');
    expect(codexAppText).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Filter and sort projects' }));
    const agentsMenuitem = await screen.findByRole('menuitem', { name: /Agents/u });
    await userEvent.click(agentsMenuitem);
    const claudeCodeMenuitemcheckbox = await screen.findByRole('menuitemcheckbox', { name: /Claude Code/u });
    await userEvent.click(claudeCodeMenuitemcheckbox);
    const secondCodexAppText = screen.queryByText('codex-app');
    expect(secondCodexAppText).toBeNull();
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: /All agents/u }));
    const thirdCodexAppText = screen.getByText('codex-app');
    expect(thirdCodexAppText).toBeDefined();
    await userEvent.keyboard('{Escape}');

    fireEvent.contextMenu(screen.getByText('claude-app'));
    await chooseRow('Delete project chats');
    const sourceProjectFolderText = screen.getByText(/^Your code/u);
    expect(sourceProjectFolderText).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));
    expect(onDeleteProject).toHaveBeenCalledWith(expect.objectContaining({ id: 'claude' }));
  });

  test('deletes a folder from every agent, and asks again about what failed', async () => {
    const codexProject: ProjectSummary = {
      ...project('codex', 'app'),
      agent: 'codex',
      actualPath: '/repo/app',
    };
    const claudeProject: ProjectSummary = {
      ...project('claude', 'app'),
      actualPath: '/repo/app',
      lastActivityMs: codexProject.lastActivityMs + 1,
    };
    const refusal = new Error('codex is busy');
    const both = [claudeProject, codexProject];
    const onDeleteProject = vi.fn<ComponentProps<typeof Pane>['onDeleteProject']>()
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(refusal)
      .mockResolvedValueOnce();

    render(
      <Pane
        {...base}
        projects={both}
        sessions={[]}
        onDeleteProject={onDeleteProject}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Delete the chats of app' }));
    await screen.findByText('Delete all chats of app?');
    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));

    const reason = await screen.findByText('codex is busy');
    expect(reason).toBeDefined();
    const rest = await screen.findByText(/^Delete \d+ chats? of app\?$/u);
    expect(rest).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    const order = onDeleteProject.mock.calls
      .map(([deleted]) => {
        return deleted.agent;
      });

    expect(order).toEqual([
      'claude',
      'codex',
      'codex',
    ]);
  });

  test('adds and drops agents one at a time from the project funnel', async () => {
    const codexProject: ProjectSummary = {
      ...project('codex', 'codex-app'),
      agent: 'codex',
    };
    const cursorProject: ProjectSummary = {
      ...project('cursor', 'cursor-app'),
      agent: 'cursor',
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [
      project('claude', 'claude-app'),
      codexProject,
      cursorProject,
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Filter and sort projects' }));
    const agentsMenuitem = await screen.findByRole('menuitem', { name: /Agents/u });
    await userEvent.click(agentsMenuitem);

    const claudeCodeMenuitemcheckbox = await screen.findByRole('menuitemcheckbox', { name: /Claude Code/u });
    await userEvent.click(claudeCodeMenuitemcheckbox);
    const codexAppText = screen.queryByText('codex-app');
    expect(codexAppText).toBeNull();
    const cursorAppText = screen.queryByText('cursor-app');
    expect(cursorAppText).toBeNull();

    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: /Codex CLI/u }));
    const secondCodexAppText = screen.getByText('codex-app');
    expect(secondCodexAppText).toBeDefined();
    const secondCursorAppText = screen.queryByText('cursor-app');
    expect(secondCursorAppText).toBeNull();

    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: /Claude Code/u }));
    const claudeAppText = screen.queryByText('claude-app');
    expect(claudeAppText).toBeNull();
    const thirdCodexAppText = screen.getByText('codex-app');
    expect(thirdCodexAppText).toBeDefined();
  });

  test('narrows the session list to a recent window from the funnel', async () => {
    const fresh = {
      ...session('fresh', 'Fresh'),
      lastTimestampMs: base.nowMs - 2 * 86_400_000,
    };
    const stale = {
      ...session('stale', 'Stale'),
      lastTimestampMs: base.nowMs - 40 * 86_400_000,
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'selected')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [fresh, stale];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    const staleText = screen.getByText('Stale');
    expect(staleText).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: 'Filter and sort chats' }));
    const dateMenuitem = await screen.findByRole('menuitem', { name: /Date/u });
    await userEvent.click(dateMenuitem);
    const lastDaysMenuitemradio = await screen.findByRole('menuitemradio', { name: 'Last 7 days' });
    await userEvent.click(lastDaysMenuitemradio);

    const secondStaleText = screen.queryByText('Stale');
    expect(secondStaleText).toBeNull();
    const freshText = screen.getByText('Fresh');
    expect(freshText).toBeDefined();
  });

  test('renames and deletes sessions through confirmed dialogs', async () => {
    const onRenameSession = vi.fn(() => {
      return Promise.resolve();
    });
    const onDeleteSessions = vi.fn(() => {
      return Promise.resolve([]);
    });

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'app')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Old title')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        onRenameSession={onRenameSession}
        onDeleteSessions={onDeleteSessions}
      />,
    );

    await openProject('app');
    fireEvent.contextMenu(screen.getByText('Old title'));
    await chooseRow('Rename chat in Claude Code');
    await userEvent.clear(screen.getByLabelText('Chat title'));
    await userEvent.type(screen.getByLabelText('Chat title'), 'New title');
    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
    expect(onRenameSession).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'New title');

    await waitFor(() => {
      const dialog = screen.queryByRole('dialog');
      expect(dialog).toBeNull();
    });

    fireEvent.contextMenu(screen.getByText('Old title'));
    await chooseRow('Delete chat');
    const dialog = screen.getByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(onDeleteSessions).toHaveBeenCalledWith(sessions);

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });
  });

  test('selects multiple sessions and only offers bulk deletion', async () => {
    const onDeleteSessions = vi.fn(() => {
      return Promise.resolve([]);
    });

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'app')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      session('a', 'First session'),
      session('b', 'Second session'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        onDeleteSessions={onDeleteSessions}
      />,
    );

    await openProject('app');
    await userEvent.click(screen.getByRole('button', { name: 'Select chats' }));
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyDown(window, { key: 'Escape' });
    const selectSessionsButton = screen.getByRole('button', { name: 'Select chats' });
    expect(selectSessionsButton).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Select chats' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    const selectedText = screen.getByText('2 selected');
    expect(selectedText).toBeDefined();
    const sidebarCheckCheckeds = screen.getAllByRole('checkbox', { name: /(First|Second) session/, checked: true });
    expect(sidebarCheckCheckeds).toHaveLength(2);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    const secondSelectedText = screen.getByText('Select all chats');
    expect(secondSelectedText).toBeDefined();
    const emptyBoxes = screen.getAllByRole('checkbox', { name: /(First|Second) session/, checked: false });
    expect(emptyBoxes).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'First session' }));
    await userEvent.click(screen.getByRole('button', { name: 'First session' }));
    await userEvent.click(screen.getByRole('button', { name: 'First session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Second session' }));

    for (const row of document.querySelectorAll('[data-menu-row]')) {
      const reached = fireEvent.contextMenu(row);
      const menu = screen.queryByRole('menu');

      expect(reached).toBe(false);
      expect(menu).toBeNull();
    }

    await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }));

    await waitFor(() => {
      expect(onDeleteSessions).toHaveBeenCalledWith(sessions);
    });

    expect(onDeleteSessions).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ id: 'b' }),
    ]);

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    const secondSelectSessionsButton = screen.getByRole('button', { name: 'Select chats' });
    expect(secondSelectSessionsButton).toBeDefined();
  });

  test('reports mutation failures and lets dialogs dismiss', async () => {
    const failingProjectDelete = vi.fn(() => {
      const error = new Error('project delete denied');
      return Promise.reject(error);
    });
    const failingRename = vi.fn(() => {
      const error = new Error('rename denied');
      return Promise.reject(error);
    });
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Old title')];
    const failingDelete = vi.fn((targets: readonly SessionSummary[]) => {
      const failures = targets
        .map((target) => {
          const failure = {
            session: target,
            reason: 'delete denied',
          };
          return failure;
        });
      return Promise.resolve(failures);
    });

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'app')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        onDeleteProject={failingProjectDelete}
        onRenameSession={failingRename}
        onDeleteSessions={failingDelete}
      />,
    );

    fireEvent.contextMenu(screen.getByText('app'));
    await chooseRow('Delete project chats');
    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));
    const alert = await screen.findByText('project delete denied');
    expect(alert).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    await openProject('app');
    fireEvent.contextMenu(screen.getByText('Old title'));
    await chooseRow('Rename chat in Claude Code');
    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
    const alertAlert = await screen.findByText('rename denied');
    expect(alertAlert).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      const dialog = screen.queryByRole('dialog');
      expect(dialog).toBeNull();
    });

    fireEvent.contextMenu(screen.getByText('Old title'));
    await chooseRow('Delete chat');
    const dialog = screen.getByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    const refusal = await screen.findByText('1 chat file could not be deleted. delete denied');
    expect(refusal).toBeDefined();

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });
  });
});

describe('SidebarPane bulk actions', () => {
  test('picks a chat from its menu, and keeps it picked when the delete is called off', async () => {
    const onDeleteSessions = vi.fn(() => {
      return Promise.resolve([]);
    });
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      session('a', 'Login fix'),
      session('b', 'Parser work'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        onDeleteSessions={onDeleteSessions}
      />,
    );

    fireEvent.contextMenu(screen.getByText('Login fix'));
    await chooseRow('Select');
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }));
    await screen.findByRole('alertdialog');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    const stillPicked = screen.getByText('1 selected');
    expect(stillPicked).toBeDefined();
    expect(onDeleteSessions).not.toHaveBeenCalled();
  });

  const enterSelection = async (): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name: 'Select chats' }));
  };

  test('exports the selected sessions to a file', async () => {
    const clicked = vi.fn();

    stubRequests(vi.fn(() => {
      const answer = {
        entries: [],
        total: 0,
        messageCount: 0,
        hasMore: false,
        nextOffset: 0,
      };
      return answer;
    }));

    vi.stubGlobal('URL', {
      createObjectURL: () => {
        return 'blob:x';
      },
      revokeObjectURL: () => {
        return undefined;
      },
    });

    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(clicked);

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      session('a', 'Login fix'),
      session('b', 'Parser work'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await enterSelection();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));

    await waitFor(() => {
      expect(clicked).toHaveBeenCalled();
    });

    vi.restoreAllMocks();
  });

  test('names the export file generically when no project is selected', async () => {
    const names: string[] = [];

    stubRequests(vi.fn(() => {
      const answer = {
        entries: [],
        total: 0,
        messageCount: 0,
        hasMore: false,
        nextOffset: 0,
      };
      return answer;
    }));

    vi.stubGlobal('URL', {
      createObjectURL: () => {
        return 'blob:x';
      },
      revokeObjectURL: () => {
        return undefined;
      },
    });

    vi.spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function capture(this: HTMLAnchorElement) {
        names.push(this.download);
      });

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix')];

    render(
      <Pane
        {...base}
        selectedProject={null}
        projects={projects}
        sessions={sessions}
      />,
    );

    await enterSelection();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));

    await waitFor(() => {
      expect(names).toEqual(['sessions.md']);
    });

    vi.restoreAllMocks();
  });

  test('names the export file for the report agent when no project is selected', async () => {
    const names: string[] = [];

    stubRequests(vi.fn(() => {
      const answer = {
        entries: [],
        total: 0,
        messageCount: 0,
        hasMore: false,
        nextOffset: 0,
      };
      return answer;
    }));

    vi.stubGlobal('URL', {
      createObjectURL: () => {
        return 'blob:x';
      },
      revokeObjectURL: () => {
        return undefined;
      },
    });

    vi.spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function capture(this: HTMLAnchorElement) {
        names.push(this.download);
      });

    const reportScope: ComponentProps<typeof Pane>['reportScope'] = { agent: 'claude' };
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix')];

    render(
      <Pane
        {...base}
        selectedProject={null}
        reportScope={reportScope}
        projects={projects}
        sessions={sessions}
      />,
    );

    await enterSelection();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));

    await waitFor(() => {
      expect(names).toEqual(['Claude Code.md']);
    });

    vi.restoreAllMocks();
  });

  test('says so when a selected session could not be exported', async () => {
    stubRequests(vi.fn(() => {
      return failWith('gone');
    }));

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      session('a', 'Login fix'),
      session('b', 'Parser work'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await enterSelection();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));

    const couldNotExportText = await screen.findByText('Could not export every selected chat.');
    expect(couldNotExportText).toBeDefined();
  });
});

describe('SidebarPane session groups', () => {
  test('collapses a recency group and opens it again', async () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      session('a', 'Login fix'),
      session('b', 'Logout bug'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    const loginFixText = screen.getByText('Login fix');
    expect(loginFixText).toBeDefined();

    const header = screen.getByRole('button', {
      name: /^(?:Today|This week|Earlier)/u,
      expanded: true,
    });

    await userEvent.click(header);

    const secondLoginFixText = screen.queryByText('Login fix');
    expect(secondLoginFixText).toBeNull();

    await userEvent.click(header);

    const thirdLoginFixText = screen.getByText('Login fix');
    expect(thirdLoginFixText).toBeDefined();
  });
});

describe('SidebarPane session threads', () => {
  const MINUTE = 60_000;
  const START = Date.UTC(2026, 0, 2, 9);

  const part = (
    id: string,
    startMs: number,
    endMs: number,
    rootUuid?: string,
  ): SessionSummary => {
    const sessionSummary: SessionSummary = {
      ...session(id, `Part ${id}`),
      cwd: '/repo/app',
      firstTimestampMs: startMs,
      lastTimestampMs: endMs,
      messageCount: id === 'a' ? 9 : 5,
      rootUuid,
    };
    return sessionSummary;
  };

  test('shows a rewound conversation as one row that opens to its parts', async () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      part('a', START, START + 10 * MINUTE, 'root-1'),
      part('b', START + 11 * MINUTE, START + 20 * MINUTE, 'root-1'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    const partAText = screen.getByText('Part a');
    expect(partAText).toBeDefined();
    const partBText = screen.queryByText('Part b');
    expect(partBText).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '2 parts' }));
    const secondPartBText = screen.getByText('Part b');
    expect(secondPartBText).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: '2 parts' }));
    const thirdPartBText = screen.queryByText('Part b');
    expect(thirdPartBText).toBeNull();
  });

  test('opens to its parts for a reduced-motion reader too', async () => {
    vi.stubGlobal('matchMedia', () => {
      const value = {
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
      return value;
    });

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      part('a', START, START + 10 * MINUTE, 'root-1'),
      part('b', START + 11 * MINUTE, START + 20 * MINUTE, 'root-1'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '2 parts' }));
    const partBText = screen.getByText('Part b');
    expect(partBText).toBeDefined();
  });

  test('leaves transcripts with different roots as their own rows', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      part('a', START, START + 10 * MINUTE, 'root-1'),
      part('b', START + 11 * MINUTE, START + 20 * MINUTE, 'root-2'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    const partAText = screen.getByText('Part a');
    expect(partAText).toBeDefined();
    const partBText = screen.getByText('Part b');
    expect(partBText).toBeDefined();
    const partsButton = screen.queryByRole('button', { name: /parts/ });
    expect(partsButton).toBeNull();
  });
});

describe('SidebarPane branches', () => {
  const onBranch = (id: string, title: string, branch?: string): SessionSummary => {
    const sessionSummary: SessionSummary = {
      ...session(id, title),
      gitBranch: branch,
    };
    return sessionSummary;
  };

  test('finds sessions by the branch they were on', async () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [
      onBranch('a', 'Alpha', 'feat/login'),
      onBranch('b', 'Beta', 'main'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    await userEvent.type(screen.getByLabelText('Filter chats'), 'feat/');

    const alphaText = screen.getByText('Alpha');
    expect(alphaText).toBeDefined();
    const betaText = screen.queryByText('Beta');
    expect(betaText).toBeNull();
  });
});

describe('SidebarPane collapsed columns', () => {
  test('folds the projects drawer to its marks and unfolds it again', async () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Hide projects' }));

    const webappButton = screen.getByRole('button', { name: 'webapp' });
    expect(webappButton).toBeDefined();

    await waitFor(() => {
      const filterProjectsControl = screen.queryByLabelText('Filter projects');
      expect(filterProjectsControl).toBeNull();
    });

    const stored = localStorage.getItem(projectsDrawerStorageKey);
    expect(stored).toBe('false');

    await userEvent.click(screen.getByRole('button', { name: 'Show projects' }));

    const secondFilterProjectsControl = screen.getByLabelText('Filter projects');
    expect(secondFilterProjectsControl).toBeDefined();

    await waitFor(() => {
      const secondWebappButton = screen.queryByRole('button', { name: 'webapp' });
      expect(secondWebappButton).toBeNull();
    });
  });

  test('opens a project and the whole machine from the folded drawer', async () => {
    const onSelectProject = vi.fn();
    const onSelectAllProjects = vi.fn();

    const projects: ComponentProps<typeof Pane>['projects'] = [
      project('p1', 'webapp'),
      project('p2', 'cli-tool'),
    ];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
        onSelectProject={onSelectProject}
        onSelectAllProjects={onSelectAllProjects}
      />,
    );

    await userEvent.type(screen.getByLabelText('Filter projects'), 'cli');
    await userEvent.click(screen.getByRole('button', { name: 'Hide projects' }));

    const webappButton = screen.queryByRole('button', { name: 'webapp' });
    expect(webappButton).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'cli-tool' }));

    expect(onSelectProject).toHaveBeenCalledWith(expect.objectContaining({ id: 'p2' }));

    await waitFor(() => {
      const filterProjectsControl = screen.queryByLabelText('Filter projects');
      expect(filterProjectsControl).toBeNull();
    });

    const projectsList = screen.getByRole('list', { name: 'Projects' });

    await userEvent.click(within(projectsList).getByRole('button', {
      name: 'All projects',
    }));

    expect(onSelectAllProjects).toHaveBeenCalledTimes(1);
  });

  test('folds the session list to the agent mark each row carries', async () => {
    const onSelectSession = vi.fn();

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        onSelectSession={onSelectSession}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Hide chats' }));

    const strip = screen.getByRole('button', { name: 'Login fix' });

    const ccText = within(strip).getByText('CC');
    expect(ccText).toBeDefined();

    await waitFor(() => {
      const stored = localStorage.getItem(sessionsListStorageKey);
      expect(stored).toBe('false');
    });

    await userEvent.click(strip);

    expect(onSelectSession).toHaveBeenCalledWith(expect.objectContaining({ filePath: '/r/a.jsonl' }));

    await userEvent.click(screen.getByRole('button', { name: 'Show chats' }));

    const filterSessionsControl = screen.getByLabelText('Filter chats');
    expect(filterSessionsControl).toBeDefined();

    await waitFor(() => {
      expect(strip.isConnected).toBe(false);
    });
  });

  test('restores both columns folded', () => {
    localStorage.setItem(projectsDrawerStorageKey, 'false');
    localStorage.setItem(sessionsListStorageKey, 'false');

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
      />,
    );

    const showProjectsButton = screen.getByRole('button', { name: 'Show projects' });
    expect(showProjectsButton).toBeDefined();
    const showSessionsButton = screen.getByRole('button', { name: 'Show chats' });
    expect(showSessionsButton).toBeDefined();
    const slider = screen.queryByRole('slider');
    expect(slider).toBeNull();
    const projectText = screen.queryByText('1 project');
    expect(projectText).toBeNull();
  });
});

describe('SidebarPane view scope', () => {
  test('keeps the session column out of a view that cannot open sessions', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        showSessions={false}
      />,
    );

    const webappText = screen.getByText('webapp');
    expect(webappText).toBeDefined();
    const filterSessionsControl = screen.queryByLabelText('Filter chats');
    expect(filterSessionsControl).toBeNull();
    const resizeSidebarSlider = screen.queryByRole('slider', { name: 'Resize sidebar' });
    expect(resizeSidebarSlider).toBeNull();
    const hideSessionsButton = screen.queryByRole('button', { name: 'Hide chats' });
    expect(hideSessionsButton).toBeNull();
    const showSessionsButton = screen.queryByRole('button', { name: 'Show chats' });
    expect(showSessionsButton).toBeNull();
    const loginFixButton = screen.queryByRole('button', { name: 'Login fix' });
    expect(loginFixButton).toBeNull();
  });

  test('drops the scope card where a report is always scoped to a project', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
        showAllProjects={false}
      />,
    );

    const allProjectsButton = screen.queryByRole('button', { name: /All projects/u });
    expect(allProjectsButton).toBeNull();
    const webappText = screen.getByText('webapp');
    expect(webappText).toBeDefined();
  });

  test('scopes the session list to a report agent, and badges each row with its project', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const reportScope: ComponentProps<typeof Pane>['reportScope'] = { agent: 'claude' };
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix', 'p')];

    render(
      <Pane
        {...base}
        projects={projects}
        selectedProject={null}
        reportScope={reportScope}
        projectNames={new Map([['claude:p', 'webapp']])}
        sessions={sessions}
      />,
    );

    const selectAProjectText = screen.queryByText('Select a project');
    expect(selectAProjectText).toBeNull();

    const row = screen.getByRole('button', { name: /Login fix/u }).closest('li');

    if (row == null) {
      throw new Error('the session row never rendered');
    }

    const webappText = within(row).getByText('webapp');
    expect(webappText).toBeDefined();
  });

  test('falls back to the raw project id when the name lookup misses', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const reportScope: ComponentProps<typeof Pane>['reportScope'] = { agent: 'claude' };
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix', 'p')];

    render(
      <Pane
        {...base}
        projects={projects}
        selectedProject={null}
        reportScope={reportScope}
        projectNames={new Map()}
        sessions={sessions}
      />,
    );

    const row = screen.getByRole('button', { name: /Login fix/u }).closest('li');

    if (row == null) {
      throw new Error('the session row never rendered');
    }

    const pText = within(row).getByText('p');
    expect(pText).toBeDefined();
  });

  test('leaves session rows without a project badge when no report agent is active', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [session('a', 'Login fix', 'p')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    const row = screen.getByRole('button', { name: /Login fix/u }).closest('li');

    if (row == null) {
      throw new Error('the session row never rendered');
    }

    const webappText = within(row).queryByText('webapp');
    expect(webappText).toBeNull();
  });

  test('shows the no-sessions state, not the pick-a-project one, for an empty report-agent scope', () => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const reportScope: ComponentProps<typeof Pane>['reportScope'] = { agent: 'claude' };

    render(
      <Pane
        {...base}
        projects={projects}
        selectedProject={null}
        reportScope={reportScope}
        projectNames={new Map()}
        sessions={[]}
      />,
    );

    const selectAProjectText = screen.queryByText('Select a project');
    expect(selectAProjectText).toBeNull();
    const noSessionsYetText = screen.getByText('No chats yet');
    expect(noSessionsYetText).toBeDefined();
  });

  test('leaves the scope card out of the folded strip where the view hides it', () => {
    localStorage.setItem(projectsDrawerStorageKey, 'false');

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={[]}
        showAllProjects={false}
        showSessions={false}
      />,
    );

    const showProjectsButton = screen.getByRole('button', { name: 'Show projects' });
    expect(showProjectsButton).toBeDefined();
    const allProjectsButton = screen.queryByRole('button', { name: /All projects/u });
    expect(allProjectsButton).toBeNull();
  });

  test('reads the session list from either end of its history via the funnel', async () => {
    const early = {
      ...session('a', 'Early'),
      lastTimestampMs: Date.UTC(2026, 0, 1),
    };
    const late = {
      ...session('b', 'Late'),
      lastTimestampMs: Date.UTC(2026, 0, 2),
    };

    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [early, late];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
      />,
    );

    const order = () => {
      const rows = [...document.querySelectorAll('[data-sidebar] ul button')]
        .map((row) => {
          return row.textContent;
        });

      return rows
        .findIndex((text) => {
          return text.includes('Late');
        }) < rows
        .findIndex((text) => {
          return text.includes('Early');
        })
        ? 'late-first'
        : 'early-first';
    };

    const secondOrder = order();
    expect(secondOrder).toBe('late-first');

    await userEvent.click(screen.getByRole('button', { name: 'Filter and sort chats' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Oldest first' }));

    const thirdOrder = order();
    expect(thirdOrder).toBe('early-first');
  });
});

describe('SidebarPane and Escape while chats are picked', () => {
  const chat = session('a', 'Login fix');

  const pickOne = async (onDeleteSessions = base.onDeleteSessions): Promise<void> => {
    const projects: ComponentProps<typeof Pane>['projects'] = [project('p', 'webapp')];
    const sessions: ComponentProps<typeof Pane>['sessions'] = [chat, session('b', 'Parser work')];

    render(
      <Pane
        {...base}
        projects={projects}
        sessions={sessions}
        openChat={chat}
        onDeleteSessions={onDeleteSessions}
      />,
    );

    fireEvent.contextMenu(screen.getByText('Login fix'));
    await chooseRow('Select');
    await screen.findByText('1 selected');
  };

  const openProjectMenu = (): void => {
    fireEvent.contextMenu(screen.getByText('webapp'));
  };

  const press = async (name: string): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name }));
  };

  test.each([
    [
      'the context menu of a project',
      'menu',
      openProjectMenu,
    ],
    [
      'the funnel menu',
      'menu',
      async () => {
        await press('Filter and sort projects');
      },
    ],
    [
      'the rename dialog',
      'dialog',
      async () => {
        await press('Name the open chat');
      },
    ],
    [
      'the delete dialog of the picked chats',
      'alertdialog',
      async () => {
        await press('Delete 1');
      },
    ],
    [
      'the delete dialog of a project',
      'alertdialog',
      async () => {
        openProjectMenu();
        await chooseRow('Delete project chats');
      },
    ],
  ] as const)('shuts %s first, and ends picking on the next press', async (_, role, open) => {
    await pickOne();
    await open();
    await screen.findByRole(role);
    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      const layer = screen.queryByRole(role);
      expect(layer).toBeNull();
    });

    const stillPicked = screen.queryByText('1 selected');
    expect(stillPicked).not.toBeNull();

    await userEvent.keyboard('{Escape}');

    const pickedAfter = screen.queryByText('1 selected');
    expect(pickedAfter).toBeNull();
  });

  test('keeps the picks while a delete that cannot be called off is under way', async () => {
    await pickOne(() => {
      return new Promise(() => {
        return undefined;
      });
    });

    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Delete/u }));
    await userEvent.keyboard('{Escape}');

    const stillPicked = screen.queryByText('1 selected');
    expect(stillPicked).not.toBeNull();
  });

  test('ends picking from the search field, which has no use for the key', async () => {
    await pickOne();
    await userEvent.click(screen.getByRole('textbox', { name: /chats/iu }));
    await userEvent.keyboard('{Escape}');

    const picked = screen.queryByText('1 selected');
    expect(picked).toBeNull();
  });
});

test('leaves agents and session counts off the project cards when asked, as Health does', () => {
  const webapp = project('p', 'webapp');
  const codex: typeof webapp = {
    ...webapp,
    agent: 'codex',
    id: 'p-codex',
  };
  const projects: ComponentProps<typeof Pane>['projects'] = [webapp, codex];
  const pane = {
    ...base,
    projects,
    selectedProject: webapp,
    sessions: [],
  };
  const { rerender } = render(<Pane {...pane} />);

  const list = within(screen.getByRole('list', { name: 'Projects' }));
  const agents = list.getAllByRole('button', { name: /^webapp, .+ chats?$/u });
  expect(agents).toHaveLength(2);
  const counted = list.getByRole('button', { name: /^webapp(?!,).*chats?$/u });
  expect(counted).toBeDefined();

  rerender(<ToastProvider><Pane {...pane} showActivity={false} /></ToastProvider>);

  const noAgents = list.queryAllByRole('button', { name: /^webapp, /u });
  expect(noAgents).toHaveLength(0);
  const plain = list.getByRole('button', { name: /^webapp/u });
  expect(plain.textContent).not.toMatch(/chat|\d/u);
});
