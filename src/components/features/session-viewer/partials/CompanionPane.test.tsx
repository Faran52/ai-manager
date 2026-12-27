import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { CompanionPane, type CompanionPaneProps } from './CompanionPane';

import type { EditedFile } from '@services/edits/editsService';
import type { HistoryEntry } from '@services/history/historyService';
import type { MessageFilters } from '../utils/messageFilterUtils';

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

const pane = (overrides: Partial<CompanionPaneProps> = {}): void => {
  render(
    <CompanionPane
      panel="edits"
      width={280}
      agent="claude"
      entries={[]}
      filters={filters}
      editedFiles={files}
      projectPath="/repo/alpha"
      nowMs={2}
      onResize={vi.fn()}
      onNavigate={vi.fn()}
      onOpenEdit={vi.fn()}
      onClose={vi.fn()}
      editsStatus="ready"
      {...overrides}
    />,
  );
};

test('draws nothing at all when no panel is open', () => {
  pane({ panel: 'none' });

  const complementary = screen.queryByRole('complementary');
  expect(complementary).toBeNull();
});

test('shows the edits this session made', () => {
  pane();

  const fileEditsComplementary = screen.getByRole('complementary', { name: 'File edits' });
  expect(fileEditsComplementary).toBeDefined();
  const aTsText = screen.getByText('a.ts');
  expect(aTsText).toBeDefined();
  const srcText = screen.getByText('src');
  expect(srcText).toBeDefined();
});

test('shows the navigator instead, never both', () => {
  pane({ panel: 'navigator' });

  const messageNavigatorComplementary = screen.getByRole('complementary', { name: 'Message navigator' });
  expect(messageNavigatorComplementary).toBeDefined();
  const fileEditsComplementary = screen.queryByRole('complementary', { name: 'File edits' });
  expect(fileEditsComplementary).toBeNull();
});

test('passes the profile through to the navigator', () => {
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

  pane({
    panel: 'navigator',
    entries,
    profile: 'Personal',
  });

  const claudeCodePersonalControl = screen.getByLabelText('Claude Code Personal 1');
  expect(claudeCodePersonalControl).toBeDefined();
});

test('says so when the session changed no files', () => {
  pane({ editedFiles: [] });

  const thisSessionEditedText = screen.getByText('This session edited no files.');
  expect(thisSessionEditedText).toBeDefined();
});

test('opens the edit that made a change', async () => {
  const onOpenEdit = vi.fn();

  pane({ onOpenEdit });
  await userEvent.click(screen.getByText('a.ts'));
  await userEvent.click(screen.getByText('Login fix'));

  expect(onOpenEdit).toHaveBeenCalledTimes(1);
});

test('waits for the edit scan rather than claiming nothing changed', () => {
  pane({
    editedFiles: [],
    editsStatus: 'loading',
  });

  const thisSessionEditedText = screen.queryByText('This session edited no files.');
  expect(thisSessionEditedText).toBeNull();
});

test('reports a failed edit scan', () => {
  pane({
    editedFiles: [],
    editsStatus: 'error',
    editsError: 'transcripts unreadable',
  });

  const transcriptsUnreadableText = screen.getByText('transcripts unreadable');
  expect(transcriptsUnreadableText).toBeDefined();
});

test('keeps the whole directory of a path outside the project', () => {
  pane({ projectPath: undefined });

  const repoAlphaSrcText = screen.getByText('/repo/alpha/src');
  expect(repoAlphaSrcText).toBeDefined();
});
