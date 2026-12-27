import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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

import { messageNavigatorOpenStorageKey, messageNavigatorWidthStorageKey } from '@config/storageKeys';

import { intersect } from '@mocks/intersectionObserver';

import { SessionViewer } from './SessionViewer';

beforeEach(() => {
  localStorage.setItem(messageNavigatorOpenStorageKey, 'false');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const stubPage = (): void => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      const json = JSON.stringify({
        entries: [
          {
            kind: 'user',
            uuid: 'u1',
            timestamp: '2026-05-05T10:00:00Z',
            sidechain: false,
            meta: false,
            text: 'the question',
            outcomes: [],
          },
        ],
        total: 4,
        hasMore: true,
        nextOffset: 1,
      });
      return new Response(
        json,
      );
    },
    ),
  );
};

describe('SessionViewer', () => {
  test('shows the empty state without a file', () => {
    render(
      <SessionViewer
        filePath={null}
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    const noSessionSelectedText = screen.getByText('No session selected');
    expect(noSessionSelectedText).toBeDefined();
  });

  test('names the agent and the branch the session was working on', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        gitBranch="feat/login"
        highlightTimestamp={undefined}
      />,
    );

    const featLoginText = await screen.findByText('feat/login');
    expect(featLoginText).toBeDefined();
    const claudeCodeText = screen.getByText('Claude Code');
    expect(claudeCodeText).toBeDefined();
  });

  test('names the profile a session came from', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        profile="Personal"
        highlightTimestamp={undefined}
      />,
    );

    const claudeCodePersonalText = await screen.findByText('Claude Code Personal');
    expect(claudeCodePersonalText).toBeDefined();
  });

  test('loads a feed with toolbar metadata and load-more', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        highlightTimestamp={undefined}
      />,
    );

    await waitFor(() => {
      const theQuestionText = screen.getByText('the question');
      expect(theQuestionText).toBeDefined();
    });

    const loginFixText = screen.getByText('Login fix');
    expect(loginFixText).toBeDefined();
    const loadMoreText = screen.getByText(/Load more/);
    expect(loadMoreText).toBeDefined();
  });

  test('appends the next page when load more is pressed', async () => {
    let callCount = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        callCount += 1;
        const first = callCount === 1;

        const json = JSON.stringify({
          entries: [
            {
              kind: 'user',
              uuid: first ? 'u1' : 'u2',
              timestamp: 't',
              sidechain: false,
              meta: false,
              text: first ? 'first chunk' : 'second chunk',
              outcomes: [],
            },
          ],
          total: 2,
          hasMore: first,
          nextOffset: first ? 1 : 2,
        });
        return new Response(
          json,
        );
      }),
    );

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    await waitFor(() => {
      const firstChunkText = screen.getByText('first chunk');
      expect(firstChunkText).toBeDefined();
    });

    await userEvent.click(screen.getByText(/Load more/));

    await waitFor(() => {
      const secondChunkText = screen.getByText('second chunk');
      expect(secondChunkText).toBeDefined();
    });

    const loadMoreText = screen.queryByText(/Load more/);
    expect(loadMoreText).toBeNull();
  });

  test('appends the next page when the end of the loaded rows comes into view', async () => {
    let callCount = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        callCount += 1;
        const first = callCount === 1;

        const json = JSON.stringify({
          entries: [
            {
              kind: 'user',
              uuid: first ? 'u1' : 'u2',
              timestamp: 't',
              sidechain: false,
              meta: false,
              text: first ? 'first chunk' : 'second chunk',
              outcomes: [],
            },
          ],
          total: 2,
          hasMore: first,
          nextOffset: first ? 1 : 2,
        });
        return new Response(
          json,
        );
      }),
    );

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    await waitFor(() => {
      const firstChunkText = screen.getByText('first chunk');
      expect(firstChunkText).toBeDefined();
    });

    const loadMore = document.querySelector('[data-load-more]');
    expect(loadMore).not.toBeNull();

    // Nothing is loaded while the end is still below the fold.
    intersect(false);
    const secondChunkText = screen.queryByText('second chunk');
    expect(secondChunkText).toBeNull();

    intersect(true);

    await waitFor(() => {
      const secondSecondChunkText = screen.getByText('second chunk');
      expect(secondSecondChunkText).toBeDefined();
    });

    const loadMoreText = screen.queryByText(/Load more/);
    expect(loadMoreText).toBeNull();
  });
});

describe('SessionViewer states', () => {
  test('shows the error body when loading fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return new Response('{"error":"vanished"}', { status: 404 });
    }));

    render(
      <SessionViewer
        filePath="/gone.jsonl"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    const vanishedText = await screen.findByText('vanished');
    expect(vanishedText).toBeDefined();
  });

  test('toggles sidechain visibility and refetches', async () => {
    const fetchMock = vi.fn(() => {
      return Response.json({
        entries: [
          {
            kind: 'user',
            uuid: 'u1',
            timestamp: 't',
            sidechain: false,
            meta: false,
            text: 'main line',
            outcomes: [],
          },
        ],
        total: 1,
        messageCount: 1,
        hasMore: false,
        nextOffset: 1,
      });
    },
    );

    vi.stubGlobal('fetch', fetchMock);

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    await screen.findByText('main line');
    const messageText = screen.getByText('1 message');
    expect(messageText).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: 'Include subagent activity' }));

    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test('hides subagent activity for unsupported agents', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/f.jsonl"
        agent="codex"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    await screen.findByText('the question');

    const includeSubagentActivityButton = screen.queryByRole('button', { name: 'Include subagent activity' });
    expect(includeSubagentActivityButton).toBeNull();
  });

  test('scrolls to a highlighted timestamp once entries exist', async () => {
    stubPage();
    const scrollSpy = vi.spyOn(Element.prototype, 'scrollTo')
      .mockImplementation(() => {
        return undefined;
      });

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp="2026-05-05T10:00:00Z"
      />,
    );

    await screen.findByText('the question');

    await waitFor(() => {
      expect(scrollSpy).toHaveBeenCalled();
    });
  });

  test('does not re-scroll for an already-scrolled highlight', async () => {
    stubPage();
    const scrollSpy = vi.spyOn(Element.prototype, 'scrollTo')
      .mockImplementation(() => {
        return undefined;
      });

    const view = render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp="2026-05-05T10:00:00Z"
      />,
    );
    await screen.findByText('the question');

    view.rerender(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp={undefined}
      />,
    );

    view.rerender(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp="2026-05-05T10:00:00Z"
      />,
    );

    const afterRepeat = scrollSpy.mock.calls.length;

    view.rerender(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp="2026-05-05T10:00:00Z"
      />,
    );

    expect(scrollSpy.mock.calls).toHaveLength(afterRepeat);
  });
});

describe('SessionViewer remaining states', () => {
  test('keeps showing the spinner while the first page is pending', () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return new Promise<Response>(() => {
        return undefined;
      });
    }));

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toBeDefined();
  });
});

describe('SessionViewer feedback', () => {
  test('toggles the sidechain filter state from the header', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp={undefined}
      />,
    );

    await screen.findByText('the question');

    const sidechainButton = screen.getByRole('button', { name: 'Include subagent activity' });

    await userEvent.click(sidechainButton);

    const attribute = sidechainButton.getAttribute('aria-pressed');
    expect(attribute).toBe('true');
  });
});

describe('SessionViewer conversation filters', () => {
  test('filters human and AI content types and resets the timeline', async () => {
    vi.stubGlobal('fetch', vi.fn(() => {
      return Response.json({
        entries: [
          {
            kind: 'user',
            uuid: 'u1',
            timestamp: 't1',
            sidechain: false,
            meta: false,
            text: 'visible question',
            outcomes: [],
          },
          {
            kind: 'user',
            uuid: 'u2',
            timestamp: 't2',
            sidechain: false,
            meta: false,
            text: '',
            command: '/review',
            outcomes: [],
          },
          {
            kind: 'assistant',
            uuid: 'a1',
            timestamp: 't3',
            sidechain: false,
            model: 'model-x',
            blocks: [
              {
                blockType: 'text',
                text: 'visible answer',
              },
              {
                blockType: 'thinking',
                thinking: 'private reasoning',
              },
              {
                blockType: 'tool-use',
                call: {
                  id: 'tool-1',
                  name: 'Read',
                  input: {
                    kind: 'generic',
                    rows: [],
                  },
                },
              },
            ],
          },
        ],
        total: 3,
        messageCount: 3,
        hasMore: false,
        nextOffset: 3,
      });
    }));

    render(
      <SessionViewer
        filePath="/f.jsonl"
        sessionTitle="T"
        highlightTimestamp={undefined}
      />,
    );

    await screen.findByText('visible answer');

    await userEvent.click(screen.getByRole('button', { name: 'Filter messages' }));

    const participantsMenuitem = await screen.findByRole('menuitem', { name: /Participants/ });
    await userEvent.click(participantsMenuitem);
    const assistantItem = await screen.findByRole('menuitemcheckbox', { name: 'Assistant messages' });
    await userEvent.click(assistantItem);
    const visibleAnswerText = screen.queryByText('visible answer');
    expect(visibleAnswerText).toBeNull();
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: 'User messages' }));
    const visibleQuestionText = screen.queryByText('visible question');
    expect(visibleQuestionText).toBeNull();

    const contentMenuitem = await screen.findByRole('menuitem', { name: /Content/ });
    await userEvent.click(contentMenuitem);
    const thinkingMenuitemcheckbox = await screen.findByRole('menuitemcheckbox', { name: 'Thinking' });
    await userEvent.click(thinkingMenuitemcheckbox);
    const privateReasoningText = screen.queryByText('private reasoning');
    expect(privateReasoningText).toBeNull();
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Tool activity' }));
    const readText = screen.queryByText('Read');
    expect(readText).toBeNull();
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Commands' }));
    const reviewText = screen.queryByText('/review');
    expect(reviewText).toBeNull();
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Text messages' }));
    const secondVisibleAnswerText = screen.queryByText('visible answer');
    expect(secondVisibleAnswerText).toBeNull();

    await userEvent.click(screen.getByRole('menuitem', { name: /Reset filters/ }));
    const secondVisibleQuestionText = screen.getByText('visible question');
    expect(secondVisibleQuestionText).toBeDefined();
    const thirdVisibleAnswerText = screen.getByText('visible answer');
    expect(thirdVisibleAnswerText).toBeDefined();
  });
});

describe('SessionViewer title fallbacks', () => {
  test('uses the generic title when the file path has no basename', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/"
        sessionTitle={undefined}
        highlightTimestamp={undefined}
      />,
    );

    const sessionText = screen.getByText('Session');
    expect(sessionText).toBeDefined();
    await screen.findByText('the question');
  });
});

describe('SessionViewer message navigator', () => {
  const openViewer = (): void => {
    render(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        highlightTimestamp={undefined}
      />,
    );
  };

  test('opens by default, closes from its header and reopens from the toolbar', async () => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');
    stubPage();
    openViewer();

    await waitFor(() => {
      const messageNavigatorControl = screen.getByLabelText('Message navigator');
      expect(messageNavigatorControl).toBeDefined();
    });

    await userEvent.click(screen.getByLabelText('Close message navigator'));
    const secondMessageNavigatorControl = screen.queryByLabelText('Message navigator');
    expect(secondMessageNavigatorControl).toBeNull();
    const stored = localStorage.getItem(messageNavigatorOpenStorageKey);
    expect(stored).toBe('false');

    await userEvent.click(screen.getByRole('button', { name: 'Navigator' }));
    const thirdMessageNavigatorControl = screen.getByLabelText('Message navigator');
    expect(thirdMessageNavigatorControl).toBeDefined();
  });

  test('swaps between the navigator and the file edits, and closes either', async () => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');
    stubPage();
    openViewer();

    await waitFor(() => {
      const messageNavigatorControl = screen.getByLabelText('Message navigator');
      expect(messageNavigatorControl).toBeDefined();
    });

    await userEvent.click(screen.getByRole('button', { name: 'File edits' }));
    const fileEditsComplementary = screen.getByRole('complementary', { name: 'File edits' });
    expect(fileEditsComplementary).toBeDefined();
    const secondMessageNavigatorControl = screen.queryByLabelText('Message navigator');
    expect(secondMessageNavigatorControl).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'File edits' }));
    const secondFileEditsComplementary = screen.queryByRole('complementary', { name: 'File edits' });
    expect(secondFileEditsComplementary).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Navigator' }));
    const thirdMessageNavigatorControl = screen.getByLabelText('Message navigator');
    expect(thirdMessageNavigatorControl).toBeDefined();

    await userEvent.click(screen.getByRole('button', { name: 'Navigator' }));
    const fourthMessageNavigatorControl = screen.queryByLabelText('Message navigator');
    expect(fourthMessageNavigatorControl).toBeNull();
  });

  test('toggles with the keyboard shortcut and ignores other keys', async () => {
    stubPage();
    openViewer();

    await waitFor(() => {
      const navigatorButton = screen.getByRole('button', { name: 'Navigator' });
      expect(navigatorButton).toBeDefined();
    });

    fireEvent.keyDown(window, {
      key: 'M',
      ctrlKey: true,
      shiftKey: true,
    });

    const messageNavigatorControl = screen.getByLabelText('Message navigator');
    expect(messageNavigatorControl).toBeDefined();

    fireEvent.keyDown(window, {
      key: 'm',
      metaKey: true,
      shiftKey: true,
    });

    await waitFor(() => {
      const secondMessageNavigatorControl = screen.queryByLabelText('Message navigator');
      expect(secondMessageNavigatorControl).toBeNull();
    });

    fireEvent.keyDown(window, {
      key: 'm',
      shiftKey: true,
    });

    const thirdMessageNavigatorControl = screen.queryByLabelText('Message navigator');
    expect(thirdMessageNavigatorControl).toBeNull();
  });

  test('scrolls the timeline to the entry the navigator picked', async () => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');
    stubPage();
    openViewer();

    await waitFor(() => {
      const userControl = screen.getByLabelText('User 1');
      expect(userControl).toBeDefined();
    });

    // The timeline it scrolls is not mounted until the loader clears.
    await waitFor(() => {
      const viewerLoading = document.querySelector('[data-viewer-loading]');
      expect(viewerLoading).toBeNull();
    });

    await userEvent.click(screen.getByLabelText('User 1'));

    expect(screen.getAllByText('the question').length).toBeGreaterThan(1);
  });

  test('restores, clamps and remembers the navigator width', async () => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');
    localStorage.setItem(messageNavigatorWidthStorageKey, '9999');
    stubPage();
    openViewer();

    await waitFor(() => {
      expect(screen.getByLabelText('Message navigator').style.width).toBe('420px');
    });

    const divider = screen.getByLabelText('Resize message navigator');

    divider.setPointerCapture = (): void => {
      return undefined;
    };

    divider.hasPointerCapture = (): boolean => {
      return true;
    };

    fireEvent.pointerDown(divider, {
      pointerId: 1,
      clientX: 100,
    });

    fireEvent.pointerMove(divider, {
      pointerId: 1,
      clientX: 140,
    });

    expect(screen.getByLabelText('Message navigator').style.width).toBe('380px');
    const stored = localStorage.getItem(messageNavigatorWidthStorageKey);
    expect(stored).toBe('380');
  });

  test('falls back to the default width when nothing usable is stored', async () => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');
    localStorage.setItem(messageNavigatorWidthStorageKey, 'wide');
    stubPage();
    openViewer();

    await waitFor(() => {
      expect(screen.getByLabelText('Message navigator').style.width).toBe('280px');
    });
  });
});

describe('SessionViewer live watching', () => {
  test('marks the live badge while a refresh is in flight', async () => {
    let releaseRefresh = (): void => {
      return undefined;
    };

    let calls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        calls += 1;
        const payload = JSON.stringify({
          entries: [{
            kind: 'user',
            uuid: 'u1',
            timestamp: '2026-05-05T10:00:00Z',
            sidechain: false,
            meta: false,
            text: 'the question',
            outcomes: [],
          }],
          total: 1,
          messageCount: 1,
          hasMore: false,
          nextOffset: 1,
        });

        if (calls === 1) {
          const response = new Response(payload);
          return Promise.resolve(response);
        }

        return new Promise<Response>((resolve) => {
          releaseRefresh = () => {
            resolve(new Response(payload));
          };
        });
      }),
    );

    const { rerender } = render(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        highlightTimestamp={undefined}
        sourceModifiedMs={1}
      />,
    );

    await screen.findByText('the question');
    const watchingForTranscriptTitled = screen.getByTitle('Watching for transcript updates');
    expect(watchingForTranscriptTitled).toBeDefined();

    rerender(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        highlightTimestamp={undefined}
        sourceModifiedMs={2}
      />,
    );

    await waitFor(() => {
      const checkingForTranscriptTitled = screen.getByTitle('Checking for transcript updates');
      expect(checkingForTranscriptTitled).toBeDefined();
    });

    releaseRefresh();

    await waitFor(() => {
      const secondWatchingForTranscriptTitled = screen.getByTitle('Watching for transcript updates');
      expect(secondWatchingForTranscriptTitled).toBeDefined();
    });
  });
});

describe('SessionViewer filter menu', () => {
  test('opens from the header funnel and marks itself when a filter is on', async () => {
    stubPage();

    render(
      <SessionViewer
        filePath="/sessions/s.jsonl"
        sessionTitle="Login fix"
        highlightTimestamp={undefined}
      />,
    );

    const trigger = await screen.findByRole('button', { name: 'Filter messages' });

    expect(trigger.dataset.active).toBe('false');

    await userEvent.click(trigger);
    const contentMenuitem = await screen.findByRole('menuitem', { name: /Content/ });
    await userEvent.click(contentMenuitem);
    const thinkingMenuitemcheckbox = await screen.findByRole('menuitemcheckbox', { name: 'Thinking' });
    await userEvent.click(thinkingMenuitemcheckbox);

    expect(screen.getByRole('button', { name: 'Filter messages' }).dataset.active).toBe('true');
  });
});
