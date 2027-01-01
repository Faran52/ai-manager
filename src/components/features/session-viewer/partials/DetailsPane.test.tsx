import {
  cleanup,
  render,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { DetailsPane, type DetailsPaneProps } from './DetailsPane';

import type { EditedFile } from '@services/edits/editsService';
import type { HistoryEntry } from '@services/history/historyService';
import type { MessageFilters } from '../utils/messageFilterUtils';

interface TaskNames {
  readonly agentType?: string;
  readonly description?: string;
}

const filters: MessageFilters = {
  roles: {
    human: true,
    ai: true,
  },
  content: {
    text: true,
    thinking: true,
    tools: true,
    commands: true,
  },
};

const files: readonly EditedFile[] = [{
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
    timestampMs: 1,
    changes: 2,
  }],
}];

const OPEN: DetailsPaneProps['pane'] = {
  open: true,
  width: 280,
  maxWidth: 420,
  onOpen: vi.fn(),
  onClose: vi.fn(),
  onResize: vi.fn(),
};

const pane = async (tab: string, overrides: Partial<DetailsPaneProps> = {}): Promise<void> => {
  render(
    <DetailsPane
      pane={OPEN}
      agent="claude"
      entries={[]}
      filters={filters}
      editedFiles={files}
      projectPath="/repo/alpha"
      nowMs={2}
      onNavigate={vi.fn()}
      onOpenEdit={vi.fn()}
      includeSidechain={false}
      onToggleSidechain={vi.fn()}
      editsStatus="ready"
      {...overrides}
    />,
  );

  const control = screen.queryByRole('tab', { name: tab });

  if (control != null) {
    await userEvent.click(control);
  }
};

test('draws nothing at all while it is closed', async () => {
  await pane('Outline', {
    pane: {
      ...OPEN,
      open: false,
    },
  });

  const complementary = screen.queryByRole('complementary');
  expect(complementary).toBeNull();
});

test('opens on the outline, naming the profile a chat came from', async () => {
  const entries: readonly HistoryEntry[] = [{
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't1',
    sidechain: false,
    blocks: [{
      blockType: 'text',
      text: 'answer',
    }],
  }];

  await pane('Outline', {
    entries,
    profile: 'Personal',
  });

  const message = screen.getByLabelText('Claude Code Personal 1');
  expect(message).toBeDefined();
});

test('shows the edits this chat made', async () => {
  await pane('Files');

  const file = screen.getByText('a.ts');
  expect(file).toBeDefined();
  const folder = screen.getByText('src');
  expect(folder).toBeDefined();
});

test('lists the subagents the chat started and jumps to one', async () => {
  const visited: number[] = [];

  const task = (id: string, input: TaskNames): HistoryEntry => {
    const entry: HistoryEntry = {
      kind: 'assistant',
      uuid: id,
      timestamp: '2026-05-05T10:00:00Z',
      sidechain: false,
      blocks: [
        {
          blockType: 'text',
          text: 'starting',
        },
        {
          blockType: 'tool-use',
          call: {
            id,
            name: 'Task',
            input: {
              kind: 'task',
              ...input,
            },
          },
        },
      ],
    };
    return entry;
  };

  const entries: readonly HistoryEntry[] = [
    {
      kind: 'summary',
      text: 'recap',
    },
    task('t1', {
      agentType: 'test-runner',
      description: 'Run the tests',
    }),
    task('t2', { agentType: 'explorer' }),
    task('t3', {}),
  ];

  await pane('Agents', {
    entries,
    onNavigate: (index) => {
      visited.push(index);
    },
  });

  const kind = screen.getByText('test-runner');
  expect(kind).toBeDefined();
  const unnamed = screen.getByText('Task');
  expect(unnamed).toBeDefined();
  await userEvent.click(screen.getByText('explorer'));
  await userEvent.click(screen.getByText('Run the tests'));

  const [later, earlier] = visited;
  expect(later).toBe(Number(earlier) + 1);
});

test('offers subagent activity only where the agent records it', async () => {
  const onToggleSidechain = vi.fn();
  await pane('Agents', { onToggleSidechain });

  await userEvent.click(screen.getByRole('switch', { name: 'Include subagent activity' }));
  expect(onToggleSidechain).toHaveBeenCalledTimes(1);
  const none = screen.getByText('This chat started no subagents.');
  expect(none).toBeDefined();

  cleanup();
  await pane('Agents', { onToggleSidechain: undefined });

  const control = screen.queryByRole('switch');
  expect(control).toBeNull();
});

test('says so when the session changed no files', async () => {
  await pane('Files', { editedFiles: [] });

  const thisSessionEditedText = screen.getByText('This chat edited no files.');
  expect(thisSessionEditedText).toBeDefined();
});

test('opens the edit that made a change', async () => {
  const onOpenEdit = vi.fn();

  await pane('Files', { onOpenEdit });
  await userEvent.click(screen.getByText('a.ts'));
  await userEvent.click(screen.getByText('Login fix'));

  expect(onOpenEdit).toHaveBeenCalledTimes(1);
});

test('waits for the edit scan rather than claiming nothing changed', async () => {
  await pane('Files', {
    editedFiles: [],
    editsStatus: 'loading',
  });

  const thisSessionEditedText = screen.queryByText('This chat edited no files.');
  expect(thisSessionEditedText).toBeNull();
});

test('reports a failed edit scan', async () => {
  await pane('Files', {
    editedFiles: [],
    editsStatus: 'error',
    editsError: 'transcripts unreadable',
  });

  const transcriptsUnreadableText = screen.getByText('transcripts unreadable');
  expect(transcriptsUnreadableText).toBeDefined();
});

test('keeps the whole directory of a path outside the project', async () => {
  await pane('Files', { projectPath: undefined });

  const repoAlphaSrcText = screen.getByText('/repo/alpha/src');
  expect(repoAlphaSrcText).toBeDefined();
});
