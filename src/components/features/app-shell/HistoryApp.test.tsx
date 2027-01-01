import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { appMenuEvent } from '@config/appCommands';
import {
  messageNavigatorOpenStorageKey,
  projectsDrawerStorageKey,
  sidebarWidthStorageKey,
} from '@config/storageKeys';

import { findAgentProject, type ProjectSummary } from '@services/history/historyService';

import {
  failWith,
  installBindings,
  projectIdOf,
  stubRequests,
} from '@mocks/desktopBindings';
import { chooseRow } from '@mocks/menu';
import { resizeWindow } from '@mocks/windowSize';

import { HistoryApp } from './HistoryApp';

import type { RequestName } from '@lib/apis/messages';

interface ProjectPayload {
  readonly projects: readonly ProjectSummary[];
}

const NO_STATS = { stats: null };

const NO_SESSIONS = { sessions: [] };

const projectPayload: ProjectPayload = {
  projects: [
    {
      agent: 'claude',
      id: 'proj-a',
      name: 'alpha',
      actualPath: '/repo/alpha',
      sessionCount: 1,
      messageCount: 2,
      lastActivityMs: Date.UTC(2026, 0, 1),
    },
    {
      agent: 'claude',
      id: 'proj-b',
      name: 'beta',
      sessionCount: 1,
      messageCount: 1,
      lastActivityMs: Date.UTC(2026, 0, 2),
    },
  ],
};

// The agents are only offered where there is a choice of them.
const twoAgentPayload: ProjectPayload = {
  projects: [
    ...projectPayload.projects,
    {
      agent: 'codex',
      id: 'proj-c',
      name: 'gamma',
      actualPath: '/repo/gamma',
      sessionCount: 1,
      messageCount: 1,
      lastActivityMs: Date.UTC(2025, 0, 1),
    },
  ],
};

const sessionsPayload = (name: string, agent = 'claude') => {
  const value = {
    sessions: [
      {
        agent,
        actualSessionId: 's1',
        id: 's1',
        filePath: `/r/${name}/s1.jsonl`,
        projectId: `proj-${name}`,
        title: 'The chosen one',
        summary: undefined,
        preview: 'first question',
        messageCount: 2,
        firstTimestampMs: Date.UTC(2026, 0, 1),
        lastTimestampMs: Date.UTC(2026, 0, 1, 5),
        modifiedMs: 0,
        sizeBytes: 10,
      },
    ],
  };
  return value;
};

const openProject = async (name: string): Promise<void> => {
  const label = screen.getByText(name);

  await userEvent.click(label);

  // A folder with one agent lists none: the click on its name opened it.
  const item = label.closest('li');
  const branch = item == null ? null : within(item).queryByText('Claude Code');

  if (branch != null) {
    await userEvent.click(branch);
  }
};

const messagesPayload = {
  entries: [
    {
      kind: 'user',
      uuid: 'u1',
      timestamp: '2026-01-01T00:00:00.000Z',
      sidechain: false,
      meta: false,
      text: 'the question',
      outcomes: [],
    },
    {
      kind: 'assistant',
      uuid: 'a1',
      timestamp: '2026-01-01T00:00:05.000Z',
      sidechain: false,
      model: 'm',
      blocks: [{
        blockType: 'text',
        text: 'the answer',
      }],
    },
  ],
  messageCount: 2,
  total: 2,
  hasMore: false,
  nextOffset: 2,
};

beforeEach(() => {
  localStorage.setItem(messageNavigatorOpenStorageKey, 'false');
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('HistoryApp menu commands', () => {
  const command = (name: string): void => {
    act(() => {
      window.dispatchEvent(new CustomEvent(appMenuEvent, { detail: name }));
    });
  };

  const renderShell = async (): Promise<void> => {
    stubRequests(vi.fn((name: RequestName) => {
      return name === 'projects'
        ? projectPayload
        : NO_STATS;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
  };

  test('raises the windows About and Settings live in', async () => {
    const openAbout = vi.fn<DesktopBindings['openAbout']>();
    const openSettings = vi.fn<DesktopBindings['openSettings']>();

    installBindings({
      openAbout,
      openSettings,
    });

    await renderShell();
    command('about');
    command('settings');

    expect(openAbout).toHaveBeenCalledTimes(1);
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  test('leaves the menu to the system bar on macOS', async () => {
    document.documentElement.dataset.desktop = 'darwin';
    await renderShell();

    const menuButton = screen.queryByRole('button', { name: 'Menu' });
    expect(menuButton).toBeNull();
    const header = document.querySelector('[data-app-header][data-traffic-lights="true"]');
    expect(header).not.toBeNull();

    delete document.documentElement.dataset.desktop;
  });

  test('switches to each view the menu names', async () => {
    await renderShell();

    command('viewHealth');
    const attribute = screen.getByRole('button', { name: /Health/u }).getAttribute('aria-current');
    expect(attribute).toBe('page');

    command('viewSessions');

    await waitFor(() => {
      const viewerEmptySession = document.querySelector('[data-viewer-empty], [data-session-viewer]');
      expect(viewerEmptySession).not.toBeNull();
    });
  });

  test('reloads the projects, and ignores a command it does not know', async () => {
    await renderShell();
    const request = vi.mocked(window.bindings.request);
    const before = request.mock.calls.length;

    command('reload');
    command('nonsense');

    await waitFor(() => {
      expect(request.mock.calls.length).toBeGreaterThan(before);
    });
  });

  test('shows the shortcut sheet and the health view from the menu', async () => {
    await renderShell();

    command('showShortcuts');

    await waitFor(() => {
      const shortcutList = document.querySelector('[data-shortcut-list]');
      expect(shortcutList).not.toBeNull();
    });

    command('viewHealth');
    command('viewAnalytics');

    const attribute = screen.getByRole('button', {
      name: 'Analytics',
      hidden: true,
    }).getAttribute('aria-current');
    expect(attribute).toBe('page');
  });
});

describe('HistoryApp', () => {
  test('restores and resizes the sidebar', async () => {
    localStorage.setItem(sidebarWidthStorageKey, '999');

    stubRequests(vi.fn((name: RequestName) => {
      return name === 'projects' ? projectPayload : NO_STATS;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: /^Chats/u }));

    const divider = screen.getByRole('separator', { name: 'Resize sidebar' });

    const attribute = divider.getAttribute('aria-valuenow');
    expect(attribute).toBe('520');
    divider.focus();
    await userEvent.keyboard('{ArrowLeft}');

    const ariaValuenowAttribute = divider.getAttribute('aria-valuenow');
    expect(ariaValuenowAttribute).toBe('496');

    await waitFor(() => {
      const stored = localStorage.getItem(sidebarWidthStorageKey);
      expect(stored).toBe('496');
    });
  });

  test('browses project → session → viewer end to end', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'sessions') {
        const aSessionsPayload = sessionsPayload('a');
        return aSessionsPayload;
      }

      if (name === 'messages') {
        return messagesPayload;
      }

      if (name === 'search') {
        const answer = {
          hits: [],
          truncated: false,
        };
        return answer;
      }

      const answer = { stats: null };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);

    await waitFor(() => {
      const alphaText = screen.getByText('alpha');
      expect(alphaText).toBeDefined();
    });

    expect(screen.getAllByRole('button', { name: /beta/ }).length).toBeGreaterThan(0);

    await openProject('alpha');
    await userEvent.click(screen.getByRole('button', { name: /^Chats/u }));
    const target = screen.getAllByText('The chosen one').at(0);

    if (target != null) {
      await userEvent.click(target);
    }

    const theQuestionText = await screen.findByText('the question');
    expect(theQuestionText).toBeDefined();
    const theAnswerText = await screen.findByText('the answer');
    expect(theAnswerText).toBeDefined();

    const any = fetchMock.mock.calls
      .some(([name]) => {
        return name === 'messages';
      });
    expect(any).toBe(true);
  });

  test('opens search with the slash key and switches to analytics', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'stats') {
        const answer = { stats: null };
        return answer;
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);

    await screen.findByText('alpha');

    await userEvent.keyboard('/');
    const searchHistoryControl = screen.getByLabelText('Search history');
    expect(searchHistoryControl).toBeDefined();

    await userEvent.keyboard('/');
    const searchHistorySearchHistoryControl = screen.getByLabelText('Search history');
    expect(searchHistorySearchHistoryControl).toBeDefined();

    fireEvent(window, new KeyboardEvent('keydown', { key: '/' }));
    const secondSearchHistoryControl = screen.getByLabelText('Search history');
    expect(secondSearchHistoryControl).toBeDefined();

    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      const thirdSearchHistoryControl = screen.queryByRole('textbox', { name: 'Search history' });
      expect(thirdSearchHistoryControl).toBeNull();
    });

    await userEvent.click(screen.getByRole('button', { name: /Analytics/ }));

    const noAnalyticsForText = await screen.findByText(/No analytics for/);
    expect(noAnalyticsForText).toBeDefined();
  });

  test('reads health for every project when none is selected', async () => {
    const bodies: string[] = [];
    const fetchMock = vi.fn((name: RequestName, body: object) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'agent-setup') {
        bodies.push(JSON.stringify(body));

        const answer = {
          setups: [{
            agent: 'claude',
            mcpServers: [],
            rules: [],
            modelAuth: {
              format: 'claude',
              model: 'claude-opus-5',
              authMethod: 'oauth',
            },
          }],
        };
        return answer;
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    const emptyText = await screen.findByText('No agents set up yet');
    expect(emptyText).toBeDefined();
    const noProjectSelectedText = screen.queryByText('No project selected');
    expect(noProjectSelectedText).toBeNull();
    // The empty path is the scope, and trust belongs to a project so none is claimed.
    expect(bodies).toContain(JSON.stringify({ projectPath: '' }));
    const trustUnknownText = screen.queryByText('Trust unknown');
    expect(trustUnknownText).toBeNull();
  });

  test('reads health again after a failed read, and only then says nothing is set up', async () => {
    let failing = true;

    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'agent-setup') {
        if (failing) {
          throw new Error('EACCES: permission denied');
        }

        const answer = { setups: [] };
        return answer;
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    const reason = await screen.findByText('EACCES: permission denied');
    expect(reason).toBeDefined();
    const emptyBefore = screen.queryByText('No agents set up yet');
    expect(emptyBefore).toBeNull();

    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    const emptyAfter = await screen.findByText('No agents set up yet');
    expect(emptyAfter).toBeDefined();
    const reasonAfter = screen.queryByText('EACCES: permission denied');
    expect(reasonAfter).toBeNull();
  });

  test('shows agent health for the selected project', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'agent-setup') {
        const answer = {
          setups: [
            {
              agent: 'claude',
              mcpServers: [{
                name: 'context7',
                scope: 'user',
                source: '/home/.claude.json',
                command: null,
              }],
              rules: [],
              modelAuth: {
                format: 'claude',
                model: 'claude-opus-5',
                authMethod: 'oauth',
              },
            },
          ],
        };
        return answer;
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([name]) => {
          return name === 'agent-setup';
        });
      expect(any).toBe(true);
    });

    const claudeCodeButton = await screen.findByRole('button', {
      name: /Claude Code/u,
      expanded: false,
    });
    await userEvent.click(claudeCodeButton);

    const context7Text = await screen.findByText('context7');
    expect(context7Text).toBeDefined();
  });

  test('sends a plugin toggle for the open project and re-reads health after it', async () => {
    let actionBody = '';
    const fetchMock = vi.fn((name: RequestName, body: object) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'agent-setup') {
        const answer = {
          setups: [{
            agent: 'claude',
            mcpServers: [],
            rules: [],
            modelAuth: {
              format: 'claude',
              model: 'claude-opus-5',
              authMethod: 'oauth',
            },
            plugins: [{
              id: 'review@official',
              marketplace: 'official',
              scope: 'user',
              enabled: true,
              version: '1.0.0',
              knownMarketplace: true,
            }],
          }],
        };
        return answer;
      }

      if (name === 'plugin-action') {
        actionBody = JSON.stringify(body);

        const answer = { ok: true };
        return answer;
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    const claudeCodeButton = await screen.findByRole('button', {
      name: /Claude Code/u,
      expanded: false,
    });
    await userEvent.click(claudeCodeButton);

    const pluginsButton = await screen.findByRole('button', { name: 'Plugins' });
    await userEvent.click(pluginsButton);
    const reviewSwitch = await screen.findByRole('switch', { name: 'review' });
    await userEvent.click(reviewSwitch);

    await waitFor(() => {
      const kept = fetchMock.mock.calls
        .filter(([name, body]) => {
          return name === 'agent-setup' && JSON.stringify(body).includes('/repo/alpha');
        });
      expect(kept).toHaveLength(2);
    });

    const parsed: unknown = JSON.parse(actionBody);

    expect(parsed).toEqual({
      projectPath: '/repo/alpha',
      plugin: 'review@official',
      scope: 'user',
      action: 'disable',
    });
  });

  test('surfaces a refused plugin toggle beside the plugin table', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'agent-setup') {
        const answer = {
          setups: [{
            agent: 'claude',
            mcpServers: [],
            rules: [],
            modelAuth: {
              format: 'claude',
              model: 'claude-opus-5',
              authMethod: 'oauth',
            },
            plugins: [{
              id: 'review@official',
              marketplace: 'official',
              scope: 'project',
              enabled: false,
              version: '1.0.0',
              knownMarketplace: true,
            }],
          }],
        };
        return answer;
      }

      if (name === 'plugin-action') {
        return failWith('the cli refused');
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    const claudeCodeButton = await screen.findByRole('button', {
      name: /Claude Code/u,
      expanded: false,
    });
    await userEvent.click(claudeCodeButton);

    const pluginsButton = await screen.findByRole('button', { name: 'Plugins' });
    await userEvent.click(pluginsButton);
    const reviewSwitch = await screen.findByRole('switch', { name: 'review' });
    await userEvent.click(reviewSwitch);

    const theCliRefusedText = await screen.findByText('the cli refused');
    expect(theCliRefusedText).toBeDefined();
  });
});

describe('HistoryApp cross-view flows', () => {
  test('jumps from analytics top sessions into the viewer', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'stats') {
        const answer = {
          stats: {
            projectId: 'proj-b',
            today: '2026-12-31',
            totals: {
              usageRecorded: true,
              sessions: 1,
              messages: 1,
              inputTokens: 0,
              outputTokens: 0,
              cacheCreationTokens: 0,
              cacheReadTokens: 0,
              billingTokens: 0,
              costUsd: 0,
            },
            models: [],
            tools: [],
            activity: [],
            topSessions: [{
              filePath: '/r/b/s9.jsonl',
              sessionId: 's9',
              title: 'Beta hit',
              tokens: 5,
              messages: 1,
              lastTimestampMs: Date.UTC(2026, 0, 2),
              projectId: 'proj-b',
              agent: 'claude',
            }],
          },
        };
        return answer;
      }

      if (name === 'sessions') {
        const bSessionsPayload = sessionsPayload('b');
        return bSessionsPayload;
      }

      if (name === 'messages') {
        return messagesPayload;
      }

      const answer = {
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);

    const betaHit = await screen.findByText('Beta hit');

    await userEvent.click(betaHit);

    const theQuestionText = await screen.findByText('the question');
    expect(theQuestionText).toBeDefined();
  });

  test('reports on the latest project until another is picked', async () => {
    const asked: string[] = [];

    stubRequests(vi.fn((name: RequestName, body: object) => {
      if (name === 'projects') {
        const answer = {
          projects: [
            {
              ...projectPayload.projects[0],
              lastActivityMs: 1,
            },
            {
              ...projectPayload.projects[0],
              id: 'proj-latest',
              name: 'latest',
              actualPath: '/repo/latest',
              lastActivityMs: 2,
            },
            {
              ...projectPayload.projects[1],
              lastActivityMs: 0,
            },
          ],
        };
        return answer;
      }

      if (name === 'stats') {
        asked.push(JSON.stringify(body));
      }

      const answer = {
        sessions: [],
        stats: null,
      };
      return answer;
    }));

    render(<HistoryApp />);

    const noAnalyticsForText = await screen.findByText(/No analytics for latest/u);
    expect(noAnalyticsForText).toBeDefined();
    const allProjectsButton = screen.queryByRole('button', { name: /All projects/u });
    expect(allProjectsButton).toBeNull();
    const item = asked.at(-1);
    expect(item).toContain('proj-latest');

    await openProject('alpha');

    const secondNoAnalyticsForText = await screen.findByText(/No analytics for alpha/u);
    expect(secondNoAnalyticsForText).toBeDefined();
  });

  test("shows a report agent's sessions across every project on the Sessions tab", async () => {
    const fetchMock = vi.fn((name: RequestName, body: object) => {
      if (name === 'projects') {
        return twoAgentPayload;
      }

      if (name === 'sessions') {
        const projectId = projectIdOf(body);

        const projASessionsPayload = sessionsPayload(projectId === 'proj-a' ? 'a' : 'b');
        return projASessionsPayload;
      }

      const answer = {
        stats: null,
        hits: [],
        truncated: false,
      };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);

    await screen.findByText('alpha');
    await userEvent.keyboard('1');

    const chip = await screen.findByRole('button', { name: 'Claude Code, 2 chats' });

    await userEvent.click(chip);

    const rows = await screen.findAllByText('The chosen one');

    expect(rows).toHaveLength(2);

    const rowText = rows
      .map((row) => {
        return row.closest('li')?.textContent ?? '';
      });

    const any = rowText
      .some((text) => {
        return text.includes('alpha');
      });
    expect(any).toBe(true);

    const betaAny = rowText
      .some((text) => {
        return text.includes('beta');
      });
    expect(betaAny).toBe(true);
  });

  test('does not hijack slash while typing in a filter field', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      return name === 'projects' ? projectPayload : NO_SESSIONS;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.type(screen.getByLabelText('Filter projects'), '/');

    const searchHistoryControl = screen.queryByRole('textbox', { name: 'Search history' });
    expect(searchHistoryControl).toBeNull();
  });
});

describe('HistoryApp search jump flow', () => {
  test('jumps from a search hit straight into the session', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'search') {
        const answer = {
          hits: [
            {
              filePath: '/r/a/s1.jsonl',
              projectId: 'proj-a',
              sessionId: 's1',
              role: 'user',
              timestampMs: Date.UTC(2026, 0, 1, 5),
              before: 'the ',
              match: 'question',
              after: '',
            },
          ],
          truncated: false,
        };
        return answer;
      }

      if (name === 'sessions') {
        const aSessionsPayload = sessionsPayload('a');
        return aSessionsPayload;
      }

      if (name === 'messages') {
        return messagesPayload;
      }

      const answer = { stats: null };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);

    await screen.findByText('alpha');
    await userEvent.click(screen.getByRole('button', { name: 'Search all chats (press /)' }));
    await userEvent.type(screen.getByLabelText('Search history'), 'question');

    const hitButton = await screen.findByRole('button', { name: /question/ });

    await userEvent.click(hitButton);

    const theAnswerText = await screen.findByText('the answer');
    expect(theAnswerText).toBeDefined();
  });
});

describe('HistoryApp header actions', () => {
  test('rescans projects from the header button', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      return name === 'projects' ? projectPayload : NO_SESSIONS;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: 'Refresh conversation history' }));

    await waitFor(() => {
      expect(fetchMock.mock.calls
        .filter(([name]) => {
          return name === 'projects';
        }).length).toBeGreaterThanOrEqual(2);
    });
  });

  test('closes search via the backdrop close control', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      return name === 'projects' ? projectPayload : NO_SESSIONS;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: 'Search all chats (press /)' }));
    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      const searchHistoryControl = screen.queryByRole('textbox', { name: 'Search history' });
      expect(searchHistoryControl).toBeNull();
    });
  });
});

describe('HistoryApp project and session mutations', () => {
  test('finds only matching agent projects', () => {
    const agentProject = findAgentProject(undefined, 'p', 'claude');
    expect(agentProject).toBeNull();
    const secondAgentProject = findAgentProject(projectPayload.projects, 'missing', 'claude');
    expect(secondAgentProject).toBeNull();
    const thirdAgentProject = findAgentProject(projectPayload.projects, 'proj-a', 'claude');
    expect(thirdAgentProject).toMatchObject({ name: 'alpha' });
  });

  test('clears the selected folder after deleting its history', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'sessions') {
        const aSessionsPayload = sessionsPayload('a');
        return aSessionsPayload;
      }

      if (name === 'project-delete') {
        const answer = { ok: true };
        return answer;
      }

      const answer = { stats: null };
      return answer;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');
    await openProject('alpha');

    fireEvent.contextMenu(screen.getByRole('button', { name: /^alpha/u }));
    await chooseRow('Delete project chats');
    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    await waitFor(() => {
      const selectedTrue = document.querySelector('[data-selected="true"]');
      expect(selectedTrue).toBeNull();
    });
  });

  test('deletes project history and handles session rename and deletion', async () => {
    const fetchMock = vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'sessions') {
        const aSessionsPayload = sessionsPayload('a');
        return aSessionsPayload;
      }

      if (name === 'project-delete' || name === 'session-rename' || name === 'session-delete') {
        const answer = { ok: true };
        return answer;
      }

      return messagesPayload;
    });

    stubRequests(fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    fireEvent.contextMenu(screen.getByRole('button', { name: /^beta/u }));
    await chooseRow('Delete project chats');
    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([name]) => {
          return name === 'project-delete';
        });
      expect(any).toBe(true);
    });

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    fireEvent.contextMenu(screen.getByRole('button', { name: /^beta/u }));
    await chooseRow('Delete project chats');
    await userEvent.click(screen.getByRole('button', { name: /^Delete \d+ chat/u }));

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    await openProject('alpha');
    await userEvent.click(screen.getByRole('button', { name: /^Chats/u }));
    await screen.findByText('The chosen one');
    await userEvent.click(screen.getByText('The chosen one'));
    fireEvent.contextMenu(screen.getAllByText('The chosen one')[0] ?? document.body);
    await chooseRow('Rename chat in Claude Code');
    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([name]) => {
          return name === 'session-rename';
        });
      expect(any).toBe(true);
    });

    fireEvent.contextMenu(screen.getAllByText('The chosen one')[0] ?? document.body);
    await chooseRow('Delete chat');
    const firstDialog = screen.getByRole('alertdialog');
    await userEvent.click(within(firstDialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([name]) => {
          return name === 'session-delete';
        });
      expect(any).toBe(true);
    });

    await waitFor(() => {
      const dialog = screen.queryByRole('alertdialog');
      expect(dialog).toBeNull();
    });

    fireEvent.contextMenu(screen.getAllByText('The chosen one')[0] ?? document.body);
    await chooseRow('Delete chat');
    const secondDialog = screen.getByRole('alertdialog');
    await userEvent.click(within(secondDialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      const kept = fetchMock.mock.calls
        .filter(([name]) => {
          return name === 'session-delete';
        });
      expect(kept).toHaveLength(2);
    });
  });
});

describe('HistoryApp degraded data', () => {
  test('keeps a chat that could not be deleted, and says why', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'sessions') {
        const aSessionsPayload = sessionsPayload('a');
        return aSessionsPayload;
      }

      return name === 'session-delete' ? failWith('the file is locked') : messagesPayload;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');
    await userEvent.click(screen.getByRole('button', { name: /^Chats/u }));
    const chat = await screen.findByText('The chosen one');
    fireEvent.contextMenu(chat);
    await chooseRow('Delete chat');
    const dialog = screen.getByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    const refusal = await screen.findByText(/the file is locked/u);
    expect(refusal).toBeDefined();
    const row = screen.getByRole('button', { name: 'The chosen one' });
    expect(row).toBeDefined();
  });

  test('still renders the analytics pane when projects fail to load', async () => {
    stubRequests(vi.fn(() => {
      return failWith('offline');
    }));

    render(<HistoryApp />);

    await waitFor(() => {
      const refreshConversationHistoryButton = screen.getByRole('button', { name: 'Refresh conversation history' });
      expect(refreshConversationHistoryButton).toBeDefined();
    });

    await userEvent.click(screen.getByRole('button', { name: /Analytics/ }));

    const hintText = await screen.findByText('Select a project with recorded chats.');
    expect(hintText).toBeDefined();
  });
});

describe('HistoryApp keyboard shortcuts', () => {
  const stubShell = (): void => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'stats') {
        const answer = { stats: null };
        return answer;
      }

      if (name === 'storage') {
        const answer = {
          agents: [],
          totalBytes: 0,
          partial: false,
        };
        return answer;
      }

      if (name === 'recent-edits') {
        const answer = { files: [] };
        return answer;
      }

      if (name === 'settings') {
        const answer = {
          scopes: [{
            scope: 'user',
            path: '/home/.claude/settings.json',
            exists: false,
            readable: true,
            permissions: {
              allow: [],
              deny: [],
              ask: [],
              additionalDirectories: [],
            },
            env: [],
            preservedKeys: [],
          }],
        };
        return answer;
      }

      if (name === 'agent-setup') {
        const answer = {
          setups: [],
          findings: [],
          plugins: [],
          trust: {
            known: false,
            trusted: false,
            onboarded: false,
          },
        };
        return answer;
      }

      const answer = {
        sessions: [],
        hits: [],
        truncated: false,
      };
      return answer;
    }));
  };

  test('switches views by number and reloads projects', async () => {
    stubShell();
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.keyboard('1');
    const noSessionSelectedText = screen.getByText('No chat selected');
    expect(noSessionSelectedText).toBeDefined();

    await userEvent.keyboard('3');
    const healthButton = await screen.findByRole('button', { name: /Health/ });
    expect(healthButton).toBeDefined();

    await userEvent.keyboard('2');
    const noAnalyticsForText = await screen.findByText(/No analytics for/);
    expect(noAnalyticsForText).toBeDefined();

    const beforeReload = screen.getAllByText('alpha').length;

    await userEvent.keyboard('r');

    await waitFor(() => {
      const alphaTexts = screen.getAllByText('alpha');
      expect(alphaTexts).toHaveLength(beforeReload);
    });
  });

  test('lists the bindings behind the question mark and closes again', async () => {
    stubShell();
    render(<HistoryApp />);
    await screen.findByText('alpha');

    fireEvent.keyDown(window, {
      key: '?',
      shiftKey: true,
    });

    const opened = await screen.findByRole('dialog');
    const dialog = within(opened);

    const keyboardShortcutsHeading = dialog.getByRole('heading', { name: 'Keyboard shortcuts' });
    expect(keyboardShortcutsHeading).toBeDefined();
    const searchAllChatsText = dialog.getByText('Search all chats');
    expect(searchAllChatsText).toBeDefined();
    const toggleMessageNavigatorText = dialog.getByText('Toggle message navigator');
    expect(toggleMessageNavigatorText).toBeDefined();

    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      const dialog = screen.queryByRole('dialog');
      expect(dialog).toBeNull();
    });
  });
});

describe('HistoryApp file edits', () => {
  test('opens the edits a session made beside its transcript, and jumps to the turn', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'sessions') {
        const alphaSessionsPayload = sessionsPayload('alpha');
        return alphaSessionsPayload;
      }

      if (name === 'recent-edits') {
        const answer = {
          files: [{
            path: '/repo/alpha/src/a.ts',
            edits: 1,
            writes: 0,
            sessionCount: 1,
            lastEditedMs: 1,
            recent: [{
              kind: 'edit',
              sessionId: 's1',
              sessionTitle: 'Login fix',
              sessionFilePath: '/r/alpha/s1.jsonl',
              timestampMs: Date.parse('2026-05-05T10:00:00Z'),
              changes: 1,
            }],
          }],
        };
        return answer;
      }

      if (name === 'messages') {
        return messagesPayload;
      }

      const answer = { stats: null };
      return answer;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /^Chats/ }));
    const theChosenOneText = await screen.findByText('The chosen one');
    await userEvent.click(theChosenOneText);
    const detailsButton = await screen.findByRole('button', { name: 'Details' });
    await userEvent.click(detailsButton);
    const filesTab = await screen.findByRole('tab', { name: 'Files' });
    await userEvent.click(filesTab);
    const aTsText = await screen.findByText('a.ts');
    await userEvent.click(aTsText);
    const loginFixText = await screen.findByText('Login fix');
    await userEvent.click(loginFixText);

    const turn = await screen.findByText('the question', { selector: 'p' });
    expect(turn).toBeDefined();
  });

  test('asks before it deletes the open chat from its own menu', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      if (name === 'sessions') {
        const chats = sessionsPayload('a');
        return chats;
      }

      if (name === 'recent-edits') {
        const answer = {
          files: [{
            path: '/repo/alpha/src/a.ts',
            edits: 1,
            writes: 0,
            sessionCount: 1,
            lastEditedMs: 1,
            recent: [{
              kind: 'edit',
              sessionId: 's1',
              sessionTitle: 'Login fix',
              sessionFilePath: '/r/alpha/s1.jsonl',
              timestampMs: Date.parse('2026-05-05T10:00:00Z'),
              changes: 1,
            }],
          }],
        };
        return answer;
      }

      if (name === 'messages') {
        return messagesPayload;
      }

      const answer = { stats: null };
      return answer;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /^Chats/ }));
    const theChosenOneText = await screen.findByText('The chosen one');
    await userEvent.click(theChosenOneText);
    const actions = await screen.findByRole('button', { name: 'Chat actions' });
    await userEvent.click(actions);
    const remove = await screen.findByRole('menuitem', { name: 'Delete chat' });
    await userEvent.click(remove);

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog.textContent).toContain('The chosen one');
  });
});

describe('HistoryApp in a narrow window', () => {
  const resize = (width: number): void => {
    act(() => {
      resizeWindow(width);
    });
  };

  const isShown = (role: 'button' | 'complementary', name: string): boolean => {
    return screen.queryByRole(role, { name }) != null;
  };

  const detailsPressed = (): string | null => {
    return screen.getByRole('button', { name: 'Details' }).getAttribute('aria-pressed');
  };

  const openChat = async (): Promise<void> => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');

    stubRequests(vi.fn((name: RequestName) => {
      const answers: Partial<Record<RequestName, object>> = {
        'projects': projectPayload,
        'sessions': sessionsPayload('alpha'),
        'messages': messagesPayload,
        'recent-edits': { files: [] },
      };
      return answers[name] ?? NO_STATS;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');
    await userEvent.click(screen.getByRole('button', { name: /^Chats/u }));
    const chat = await screen.findByText('The chosen one');
    await userEvent.click(chat);
    await screen.findByRole('complementary', { name: 'Details' });
  };

  test('closes the details, then folds the projects, and brings both back', async () => {
    await openChat();
    const pressedAtFirst = detailsPressed();
    expect(pressedAtFirst).toBe('true');

    resize(1320);

    await waitFor(() => {
      const details = isShown('complementary', 'Details');
      expect(details).toBe(false);
    });

    const pressed = detailsPressed();
    expect(pressed).toBe('false');
    const projectsOpen = isShown('button', 'Hide projects');
    expect(projectsOpen).toBe(true);

    resize(960);

    await waitFor(() => {
      const projectsStillOpen = isShown('button', 'Hide projects');
      expect(projectsStillOpen).toBe(false);
    });

    const chatsOpen = isShown('button', 'Hide chats');
    expect(chatsOpen).toBe(true);
    const storedDetails = localStorage.getItem(messageNavigatorOpenStorageKey);
    expect(storedDetails).toBe('true');
    const storedProjects = localStorage.getItem(projectsDrawerStorageKey);
    expect(storedProjects).toBe('true');

    resize(1440);

    await screen.findByRole('complementary', { name: 'Details' });
    await screen.findByRole('button', { name: 'Hide projects' });
    const pressedAgain = detailsPressed();
    expect(pressedAgain).toBe('true');
  });

  test('opens the details by hand at once, and gives their room back on closing', async () => {
    await openChat();
    resize(960);

    await userEvent.click(screen.getByRole('button', { name: 'Details' }));
    await screen.findByRole('complementary', { name: 'Details' });
    await screen.findByRole('button', { name: 'Show chats' });

    fireEvent.keyDown(window, {
      key: 'm',
      metaKey: true,
      shiftKey: true,
    });

    await screen.findByRole('button', { name: 'Hide chats' });
    const pressed = detailsPressed();
    expect(pressed).toBe('false');
  });

  test('stops a divider where the chat is at its minimum', async () => {
    await openChat();
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize sidebar' }), { key: 'End' });

    const divider = screen.getByRole('separator', { name: 'Resize sidebar' });
    const chats = divider.getAttribute('aria-valuenow');
    expect(chats).toBe('439');
    const details = isShown('complementary', 'Details');
    expect(details).toBe(true);
  });

  test('shows the projects in full beside a report, which has no chat to leave room for', async () => {
    await openChat();
    resize(960);
    await screen.findByRole('button', { name: 'Show projects' });
    await userEvent.click(screen.getByRole('button', { name: /^Analytics/u }));

    const hideProjects = await screen.findByRole('button', { name: 'Hide projects' });
    expect(hideProjects).toBeDefined();
  });
});

describe('HistoryApp settings', () => {
  test('reads every project at once when the pinned card is chosen', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      const answer = {
        sessions: [],
        stats: null,
      };
      return answer;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');

    await userEvent.click(screen.getByRole('button', { name: /All projects/u }));

    const attribute = screen.getByRole('button', { name: /^All projects/u })
      .closest('[data-active]')
      ?.getAttribute('data-active');

    expect(attribute)
      .toBe('true');
  });

  test('deselects the previous project once All projects is chosen', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return projectPayload;
      }

      const answer = {
        sessions: [],
        stats: null,
      };
      return answer;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');
    await openProject('alpha');

    const attribute = screen.getByRole('button', { name: /^alpha/u })
      .closest('[data-active]')
      ?.getAttribute('data-active');

    expect(attribute)
      .toBe('true');

    await userEvent.click(screen.getByRole('button', { name: /All projects/u }));

    const after = screen.getByRole('button', { name: /^alpha/u })
      .closest('[data-active]')
      ?.getAttribute('data-active');
    expect(after).toBe('false');
  });

  test('deselects the previous project once a report agent chip is chosen', async () => {
    stubRequests(vi.fn((name: RequestName) => {
      if (name === 'projects') {
        return twoAgentPayload;
      }

      const answer = {
        sessions: [],
        stats: null,
      };
      return answer;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');
    await openProject('alpha');

    const attribute = screen.getByRole('button', { name: /^alpha/u })
      .closest('[data-active]')
      ?.getAttribute('data-active');

    expect(attribute)
      .toBe('true');

    await userEvent.click(screen.getByRole('button', { name: /^All projects/u }));
    const claudeCodeSessionsButton = await screen.findByRole('button', { name: 'Claude Code, 2 chats' });
    await userEvent.click(claudeCodeSessionsButton);

    const after = screen.getByRole('button', { name: /^alpha/u })
      .closest('[data-active]')
      ?.getAttribute('data-active');
    expect(after).toBe('false');
  });

  test('reaches about from the title bar menu, where there is no menu bar to hold it', async () => {
    const openAbout = vi.fn<DesktopBindings['openAbout']>();
    installBindings({ openAbout });

    stubRequests(vi.fn((name: RequestName) => {
      return name === 'projects'
        ? projectPayload
        : NO_STATS;
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const aboutMenuitem = await screen.findByRole('menuitem', { name: 'About' });
    await userEvent.click(aboutMenuitem);

    expect(openAbout).toHaveBeenCalledTimes(1);
  });
});
