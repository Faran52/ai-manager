import { ToastProvider } from '@burni-ui/react';
import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import { ChatMenu, type ChatMenuProps } from './ChatMenu';

import type { SessionSummary } from '@services/history/historyService';

const session: SessionSummary = {
  agent: 'claude',
  actualSessionId: 'abc',
  id: 'abc',
  filePath: '/f.jsonl',
  projectId: 'p',
  cwd: '/work',
  messageCount: 2,
  firstTimestampMs: 1,
  lastTimestampMs: 1,
  modifiedMs: 1,
  sizeBytes: 1,
};

const chat = {
  agent: 'claude' as const,
  filePath: '/f.jsonl',
};

const mount = (overrides: Partial<ChatMenuProps> = {}): void => {
  render(
    <ToastProvider>
      <ChatMenu
        chat={chat}
        project="web"
        title="Login fix"
        session={session}
        onRename={vi.fn()}
        onDelete={vi.fn()}
        {...overrides}
      />
    </ToastProvider>,
  );
};

const choose = async (name: string): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: 'Chat actions' }));
  const row = await screen.findByRole('menuitem', { name });
  await userEvent.click(row);
};

beforeEach(() => {
  let calls = 0;

  stubRequests(vi.fn(() => {
    calls += 1;

    const page = {
      entries: [{
        kind: 'user',
        uuid: String(calls),
        timestamp: '2026-05-05T10:00:00Z',
        sidechain: false,
        meta: false,
        text: `message ${String(calls)}`,
        outcomes: [],
      }],
      total: 2,
      messageCount: 2,
      hasMore: calls < 2,
      nextOffset: calls,
    };
    return page;
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('copies the whole chat, not only the page on screen', async () => {
  userEvent.setup();
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  mount();

  await choose('Copy markdown');

  await waitFor(() => {
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  const text = writeText.mock.calls[0]?.[0];
  expect(text).toContain('message 1');
  expect(text).toContain('message 2');
});

test('says so when the clipboard refuses', async () => {
  userEvent.setup();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
  mount();

  await choose('Copy resume command');

  const notice = await screen.findByText('Could not copy to the clipboard.');
  expect(notice).toBeDefined();
});

test('reports a chat it could not read', async () => {
  stubRequests(vi.fn(() => {
    return failWith('gone');
  }));

  mount();

  await choose('Copy markdown');

  const notice = await screen.findByText(/gone/u);
  expect(notice).toBeDefined();
});

test.each([
  ['Export Markdown file', 'login-fix.md'],
  ['Export HTML file', 'login-fix.html'],
  ['Export JSON file', 'login-fix.json'],
])('saves a file for %s', async (label, file) => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
  const names: string[] = [];

  vi.spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function click(this: HTMLAnchorElement) {
      names.push(this.download);
    });

  mount();

  await choose('Export');
  const row = await screen.findByRole('menuitem', { name: label });
  await userEvent.click(row);

  await waitFor(() => {
    expect(names).toEqual([file]);
  });
});

test('hands the chat to the rename and delete dialogs', async () => {
  const onRename = vi.fn();
  const onDelete = vi.fn();

  mount({
    onRename,
    onDelete,
  });

  await choose('Rename');
  await choose('Delete chat');

  expect(onRename).toHaveBeenCalledWith(session);
  expect(onDelete).toHaveBeenCalledWith(session);
});

test('leaves out what an agent cannot do, and everything about a chat not listed yet', async () => {
  mount({
    session: {
      ...session,
      agent: 'cursor',
    },
  });

  await userEvent.click(screen.getByRole('button', { name: 'Chat actions' }));
  await screen.findByRole('menuitem', { name: 'Delete chat' });
  const rename = screen.queryByRole('menuitem', { name: 'Rename' });
  expect(rename).toBeNull();
});

test('offers only the exports before the chat is listed', async () => {
  mount({ session: null });
  await userEvent.click(screen.getByRole('button', { name: 'Chat actions' }));
  await screen.findByRole('menuitem', { name: 'Copy markdown' });
  const remove = screen.queryByRole('menuitem', { name: 'Delete chat' });
  expect(remove).toBeNull();
});
