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
import { messageNavigatorOpenStorageKey, sidebarWidthStorageKey } from '@config/storageKeys';

import { findAgentProject, type ProjectSummary } from '@services/history/historyService';

import { projectIdOf } from '@mocks/requestBodyFixtures';

import { HistoryApp } from './HistoryApp';

interface ProjectPayload {
  readonly projects: readonly ProjectSummary[];
}

const toPath = (url: RequestInfo | URL): string => {
  if (typeof url === 'string') {
    return url;
  }

  return url instanceof URL ? url.href : url.url;
};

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

  const item = label.closest('li');

  if (item != null) {
    await userEvent.click(within(item).getByText('Claude Code'));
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
    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL) => {
      return toPath(url).endsWith('/projects')
        ? Response.json(projectPayload)
        : Response.json({ stats: null });
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
  };

  test('raises the windows About and Settings live in', async () => {
    Object.defineProperty(window, 'bindings', {
      configurable: true,
      value: {
        desktopPlatform: () => {
          return Promise.resolve('darwin');
        },
        setApplicationMenu: () => {
          return Promise.resolve(undefined);
        },
        openAbout: vi.fn(() => {
          return Promise.resolve(undefined);
        }),
        openSettings: vi.fn(() => {
          return Promise.resolve(undefined);
        }),
      },
    });

    await renderShell();
    command('about');
    command('settings');

    expect(window.bindings?.openAbout).toHaveBeenCalledTimes(1);
    expect(window.bindings?.openSettings).toHaveBeenCalledTimes(1);

    Reflect.deleteProperty(window, 'bindings');
  });

  test('leaves the menu to the system bar on macOS', async () => {
    document.documentElement.dataset.desktop = 'darwin';
    await renderShell();

    const menuButton = screen.queryByRole('button', { name: 'Menu' });
    expect(menuButton).toBeNull();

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
    const before = vi.mocked(fetch).mock.calls.length;

    command('reload');
    command('nonsense');

    await waitFor(() => {
      expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(before);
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

    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL) => {
      return toPath(url).endsWith('/projects') ? Response.json(projectPayload) : Response.json({ stats: null });
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: /^Sessions/u }));

    const divider = screen.getByRole('slider', { name: 'Resize sidebar' });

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
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/sessions')) {
        const aSessionsPayload = sessionsPayload('a');
        return Response.json(aSessionsPayload);
      }

      if (path.endsWith('/messages')) {
        return Response.json(messagesPayload);
      }

      if (path.endsWith('/search')) {
        return Response.json({
          hits: [],
          truncated: false,
        });
      }

      return Response.json({ stats: null });
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);

    await waitFor(() => {
      const alphaText = screen.getByText('alpha');
      expect(alphaText).toBeDefined();
    });

    expect(screen.getAllByRole('button', { name: /beta/ }).length).toBeGreaterThan(0);

    await openProject('alpha');
    await userEvent.click(screen.getByRole('button', { name: /^Sessions/u }));
    const target = screen.getAllByText('The chosen one').at(0);

    if (target != null) {
      await userEvent.click(target);
    }

    const theQuestionText = await screen.findByText('the question');
    expect(theQuestionText).toBeDefined();
    const theAnswerText = await screen.findByText('the answer');
    expect(theAnswerText).toBeDefined();

    const any = fetchMock.mock.calls
      .some(([url]) => {
        return toPath(url).endsWith('/messages');
      });
    expect(any).toBe(true);
  });

  test('opens search with the slash key and switches to analytics', async () => {
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/stats')) {
        return Response.json({ stats: null });
      }

      return Response.json({
        sessions: [],
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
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
      const thirdSearchHistoryControl = screen.queryByLabelText('Search history');
      expect(thirdSearchHistoryControl).toBeNull();
    });

    await userEvent.click(screen.getByRole('button', { name: /Analytics/ }));

    const noAnalyticsForText = await screen.findByText(/No analytics for/);
    expect(noAnalyticsForText).toBeDefined();
  });

  test('reads health for every project when none is selected', async () => {
    const bodies: string[] = [];
    const fetchMock = vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/agent-setup')) {
        bodies.push(typeof init?.body === 'string' ? init.body : '');

        return Response.json({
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
        });
      }

      return Response.json({
        sessions: [],
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    const notSetUpText = await screen.findByText(/^Not set up: .*Claude Code/u);
    expect(notSetUpText).toBeDefined();
    const noProjectSelectedText = screen.queryByText('No project selected');
    expect(noProjectSelectedText).toBeNull();
    // The empty path is the scope, and trust belongs to a project so none is claimed.
    expect(bodies).toContain(JSON.stringify({ projectPath: '' }));
    const trustUnknownText = screen.queryByText('Trust unknown');
    expect(trustUnknownText).toBeNull();
  });

  test('shows agent health for the selected project', async () => {
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/agent-setup')) {
        return Response.json({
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
        });
      }

      return Response.json({
        sessions: [],
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /Health/ }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([url]) => {
          return toPath(url).endsWith('/agent-setup');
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
    const fetchMock = vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/agent-setup')) {
        return Response.json({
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
        });
      }

      if (path.endsWith('/plugin-action')) {
        actionBody = typeof init?.body === 'string' ? init.body : '';

        return Response.json({ ok: true });
      }

      return Response.json({
        sessions: [],
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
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
        .filter(([url], index) => {
          const body = fetchMock.mock.calls[index]?.[1]?.body;

          return toPath(url).endsWith('/agent-setup')
            && typeof body === 'string' && body.includes('/repo/alpha');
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
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/agent-setup')) {
        return Response.json({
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
        });
      }

      if (path.endsWith('/plugin-action')) {
        return Response.json({ error: 'the cli refused' }, { status: 502 });
      }

      return Response.json({
        sessions: [],
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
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
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/stats')) {
        return Response.json({
          stats: {
            projectId: 'proj-b',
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
        });
      }

      if (path.endsWith('/sessions')) {
        const bSessionsPayload = sessionsPayload('b');
        return Response.json(bSessionsPayload);
      }

      if (path.endsWith('/messages')) {
        return Response.json(messagesPayload);
      }

      return Response.json({
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);

    const betaHit = await screen.findByText('Beta hit');

    await userEvent.click(betaHit);

    const theQuestionText = await screen.findByText('the question');
    expect(theQuestionText).toBeDefined();
  });

  test('reports on the latest project until another is picked', async () => {
    const asked: RequestInit['body'][] = [];

    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json({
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
        });
      }

      if (path.endsWith('/stats')) {
        asked.push(init?.body);
      }

      return Response.json({
        sessions: [],
        stats: null,
      });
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
    const fetchMock = vi.fn((url: RequestInfo | URL, init?: RequestInit) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/sessions')) {
        const projectId = projectIdOf(init);

        const projASessionsPayload = sessionsPayload(projectId === 'proj-a' ? 'a' : 'b');
        return Response.json(projASessionsPayload);
      }

      return Response.json({
        stats: null,
        hits: [],
        truncated: false,
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);

    await screen.findByText('alpha');
    await userEvent.keyboard('1');

    const chip = await screen.findByRole('button', { name: 'Claude Code, 2 sessions' });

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
    vi.stubGlobal(
      'fetch',
      vi.fn((url: RequestInfo | URL) => {
        return toPath(url).endsWith('/projects') ? Response.json(projectPayload) : Response.json({ sessions: [] });
      },
      ),
    );

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.type(screen.getByLabelText('Filter projects'), '/');

    const searchHistoryControl = screen.queryByLabelText('Search history');
    expect(searchHistoryControl).toBeNull();
  });
});

describe('HistoryApp search jump flow', () => {
  test('jumps from a search hit straight into the session', async () => {
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/search')) {
        return Response.json({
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
        });
      }

      if (path.endsWith('/sessions')) {
        const aSessionsPayload = sessionsPayload('a');
        return Response.json(aSessionsPayload);
      }

      if (path.endsWith('/messages')) {
        return Response.json(messagesPayload);
      }

      return Response.json({ stats: null });
    });

    vi.stubGlobal('fetch', fetchMock);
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
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      return toPath(url).endsWith('/projects') ? Response.json(projectPayload) : Response.json({ sessions: [] });
    },
    );

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: 'Refresh conversation history' }));

    await waitFor(() => {
      expect(fetchMock.mock.calls
        .filter(([url]) => {
          return toPath(url).endsWith('/projects');
        }).length).toBeGreaterThanOrEqual(2);
    });
  });

  test('closes search via the backdrop close control', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: RequestInfo | URL) => {
        return toPath(url).endsWith('/projects') ? Response.json(projectPayload) : Response.json({ sessions: [] });
      },
      ),
    );

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: 'Search all chats (press /)' }));
    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      const searchHistoryControl = screen.queryByLabelText('Search history');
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
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/sessions')) {
        const aSessionsPayload = sessionsPayload('a');
        return Response.json(aSessionsPayload);
      }

      if (path.endsWith('/project-delete')) {
        return Response.json({ ok: true });
      }

      return Response.json({ stats: null });
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');
    await openProject('alpha');

    fireEvent.contextMenu(screen.getByRole('button', { name: 'Select a project: alpha' }));
    await userEvent.click(screen.getByText('Delete project history'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => {
      const dialog = screen.queryByRole('dialog');
      expect(dialog).toBeNull();
    });

    await waitFor(() => {
      const selectedTrue = document.querySelector('[data-selected="true"]');
      expect(selectedTrue).toBeNull();
    });
  });

  test('deletes project history and handles session rename and deletion', async () => {
    const fetchMock = vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      if (path.endsWith('/sessions')) {
        const aSessionsPayload = sessionsPayload('a');
        return Response.json(aSessionsPayload);
      }

      if (path.endsWith('/project-delete') || path.endsWith('/session-rename') || path.endsWith('/session-delete')) {
        return Response.json({ ok: true });
      }

      return Response.json(messagesPayload);
    });

    vi.stubGlobal('fetch', fetchMock);
    render(<HistoryApp />);
    await screen.findByText('alpha');
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Select a project: beta' }));
    await userEvent.click(screen.getByText('Delete project history'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([url]) => {
          return toPath(url).endsWith('/project-delete');
        });
      expect(any).toBe(true);
    });

    await waitFor(() => {
      const dialog = screen.queryByRole('dialog');
      expect(dialog).toBeNull();
    });

    fireEvent.contextMenu(screen.getByRole('button', { name: 'Select a project: beta' }));
    await userEvent.click(screen.getByText('Delete project history'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => {
      const dialog = screen.queryByRole('dialog');
      expect(dialog).toBeNull();
    });

    await openProject('alpha');
    await userEvent.click(screen.getByRole('button', { name: /^Sessions/u }));
    await screen.findByText('The chosen one');
    await userEvent.click(screen.getByText('The chosen one'));
    fireEvent.contextMenu(screen.getAllByText('The chosen one')[0] ?? document.body);
    await userEvent.click(screen.getByText('Rename session in Claude Code'));
    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([url]) => {
          return toPath(url).endsWith('/session-rename');
        });
      expect(any).toBe(true);
    });

    fireEvent.contextMenu(screen.getAllByText('The chosen one')[0] ?? document.body);
    await userEvent.click(screen.getByText('Delete session'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => {
      const any = fetchMock.mock.calls
        .some(([url]) => {
          return toPath(url).endsWith('/session-delete');
        });
      expect(any).toBe(true);
    });

    await screen.findByText('The chosen one');
    fireEvent.contextMenu(screen.getAllByText('The chosen one')[0] ?? document.body);
    await userEvent.click(screen.getByText('Delete session'));
    await userEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => {
      const kept = fetchMock.mock.calls
        .filter(([url]) => {
          return toPath(url).endsWith('/session-delete');
        });
      expect(kept).toHaveLength(2);
    });
  });
});

describe('HistoryApp degraded data', () => {
  test('still renders the analytics pane when projects fail to load', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return new Response('{"error":"offline"}', { status: 500 });
    }));

    render(<HistoryApp />);

    await waitFor(() => {
      const refreshConversationHistoryButton = screen.getByRole('button', { name: 'Refresh conversation history' });
      expect(refreshConversationHistoryButton).toBeDefined();
    });

    await userEvent.click(screen.getByRole('button', { name: /Analytics/ }));

    const noAnalyticsForText = await screen.findByText(/No analytics for/);
    expect(noAnalyticsForText).toBeDefined();
  });
});

describe('HistoryApp keyboard shortcuts', () => {
  const stubShell = (): void => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: RequestInfo | URL) => {
        const path = toPath(url);

        if (path.endsWith('/projects')) {
          return Response.json(projectPayload);
        }

        if (path.endsWith('/stats')) {
          return Response.json({ stats: null });
        }

        if (path.endsWith('/prompts')) {
          return Response.json({
            prompts: [],
            projects: [],
            total: 0,
          });
        }

        if (path.endsWith('/storage')) {
          return Response.json({
            agents: [],
            totalBytes: 0,
            partial: false,
          });
        }

        if (path.endsWith('/recent-edits')) {
          return Response.json({ files: [] });
        }

        if (path.endsWith('/settings')) {
          return Response.json({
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
          });
        }

        if (path.endsWith('/agent-setup')) {
          return Response.json({
            setups: [],
            findings: [],
            plugins: [],
            trust: {
              known: false,
              trusted: false,
              onboarded: false,
            },
          });
        }

        return Response.json({
          sessions: [],
          hits: [],
          truncated: false,
        });
      }),
    );
  };

  test('switches views by number and reloads projects', async () => {
    stubShell();
    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.keyboard('1');
    const noSessionSelectedText = screen.getByText('No session selected');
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

    const dialog = within(screen.getByRole('dialog'));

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
    vi.stubGlobal(
      'fetch',
      vi.fn((url: RequestInfo | URL) => {
        const path = toPath(url);

        if (path.endsWith('/projects')) {
          return Response.json(projectPayload);
        }

        if (path.endsWith('/sessions')) {
          const alphaSessionsPayload = sessionsPayload('alpha');
          return Response.json(alphaSessionsPayload);
        }

        if (path.endsWith('/recent-edits')) {
          return Response.json({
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
          });
        }

        if (path.endsWith('/messages')) {
          return Response.json(messagesPayload);
        }

        return Response.json({ stats: null });
      }),
    );

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await openProject('alpha');

    await userEvent.click(screen.getByRole('button', { name: /^Sessions/ }));
    const theChosenOneText = await screen.findByText('The chosen one');
    await userEvent.click(theChosenOneText);
    const fileEditsButton = await screen.findByRole('button', { name: 'File edits' });
    await userEvent.click(fileEditsButton);
    const aTsText = await screen.findByText('a.ts');
    await userEvent.click(aTsText);
    const loginFixText = await screen.findByText('Login fix');
    await userEvent.click(loginFixText);

    const theQuestionText = await screen.findByText('the question');
    expect(theQuestionText).toBeDefined();
  });
});

describe('HistoryApp settings', () => {
  test('reads every project at once when the pinned card is chosen', async () => {
    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      return Response.json({
        sessions: [],
        stats: null,
      });
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');

    await userEvent.click(screen.getByRole('button', { name: /All projects/u }));

    const attribute = screen.getByRole('button', { name: /All projects/u }).getAttribute('aria-pressed');

    expect(attribute)
      .toBe('true');
  });

  test('deselects the previous project once All projects is chosen', async () => {
    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      return Response.json({
        sessions: [],
        stats: null,
      });
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');
    await openProject('alpha');

    const attribute = screen.getByRole('button', { name: /^alpha, Claude Code/u }).getAttribute('aria-pressed');

    expect(attribute)
      .toBe('true');

    await userEvent.click(screen.getByRole('button', { name: /All projects/u }));

    const alphaClaudeCodeButton = screen.queryByRole('button', { name: /^alpha, Claude Code/u });
    expect(alphaClaudeCodeButton).toBeNull();
  });

  test('deselects the previous project once a report agent chip is chosen', async () => {
    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL) => {
      const path = toPath(url);

      if (path.endsWith('/projects')) {
        return Response.json(projectPayload);
      }

      return Response.json({
        sessions: [],
        stats: null,
      });
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');
    await userEvent.keyboard('1');
    await openProject('alpha');

    const attribute = screen.getByRole('button', { name: /^alpha, Claude Code/u }).getAttribute('aria-pressed');

    expect(attribute)
      .toBe('true');

    const claudeCodeSessionsButton = await screen.findByRole('button', { name: 'Claude Code, 2 sessions' });
    await userEvent.click(claudeCodeSessionsButton);

    const alphaClaudeCodeButton = screen.queryByRole('button', { name: /^alpha, Claude Code/u });
    expect(alphaClaudeCodeButton).toBeNull();
  });

  test('reaches about from the title bar menu, where there is no menu bar to hold it', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);

    vi.stubGlobal('fetch', vi.fn((url: RequestInfo | URL) => {
      return toPath(url).endsWith('/projects')
        ? Response.json(projectPayload)
        : Response.json({ stats: null });
    }));

    render(<HistoryApp />);
    await screen.findByText('alpha');

    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const aboutMenuitem = await screen.findByRole('menuitem', { name: 'About' });
    await userEvent.click(aboutMenuitem);

    expect(open).toHaveBeenCalledWith('/about', 'ai-manager-about', expect.any(String));
  });
});
