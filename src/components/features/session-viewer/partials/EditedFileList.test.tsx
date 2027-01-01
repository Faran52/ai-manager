import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { stubRequests } from '@mocks/desktopBindings';
import { changedRows } from '@mocks/diffFixtures';

import { EditedFileList } from './EditedFileList';

import type { RequestName } from '@lib/apis/messages';
import type { EditedFile } from '@services/edits/editsService';

const NOW = Date.parse('2026-08-28T12:00:00Z');

const file: EditedFile = {
  path: '/repo/src/a.ts',
  edits: 3,
  writes: 1,
  sessionCount: 2,
  lastEditedMs: NOW - 60_000,
  recent: [
    {
      kind: 'edit',
      sessionId: 's1',
      sessionTitle: 'Login fix',
      sessionFilePath: '/sessions/s1.jsonl',
      timestampMs: NOW - 60_000,
      changes: 3,
    },
    {
      kind: 'write',
      sessionId: 's2',
      sessionTitle: 'First draft',
      sessionFilePath: '/sessions/s2.jsonl',
      timestampMs: NOW - 600_000,
      changes: 1,
    },
  ],
};

const noop = (): void => {
  return undefined;
};

test('names the file and puts its directory underneath, counting every change', () => {
  const files = [file];

  render(
    <EditedFileList
      files={files}
      projectPath="/repo"
      nowMs={NOW}
      onOpenEdit={noop}
    />,
  );

  const aTsText = screen.getByText('a.ts');
  expect(aTsText).toBeDefined();
  const changesText = screen.getByText('4 changes');
  expect(changesText).toBeDefined();
});

test('prints no directory line for a file at the project root', () => {
  const files = [{
    ...file,
    path: '/repo/README.md',
  }];

  render(
    <EditedFileList
      files={files}
      projectPath="/repo"
      nowMs={NOW}
      onOpenEdit={noop}
    />,
  );

  const readmeMdText = screen.getByText('README.md');
  expect(readmeMdText).toBeDefined();
  const repoText = screen.queryByText('/repo');
  expect(repoText).toBeNull();
});

test('expands to the sessions that touched it, then collapses', async () => {
  const files = [file];

  render(
    <EditedFileList
      files={files}
      projectPath="/repo"
      nowMs={NOW}
      onOpenEdit={noop}
    />,
  );

  const loginFixText = screen.queryByText('Login fix');
  expect(loginFixText).toBeNull();
  const closedRow = screen.getByRole('button', { expanded: false });
  expect(closedRow).toBeDefined();

  await userEvent.click(screen.getByText('a.ts'));

  const openRow = screen.getByRole('button', { expanded: true });
  expect(openRow).toBeDefined();
  const secondLoginFixText = screen.getByText('Login fix');
  expect(secondLoginFixText).toBeDefined();
  const firstDraftText = screen.getByText('First draft');
  expect(firstDraftText).toBeDefined();
  const editedText = screen.getByText('edited');
  expect(editedText).toBeDefined();
  const wroteText = screen.getByText('wrote');
  expect(wroteText).toBeDefined();

  await userEvent.click(screen.getByText('a.ts'));
  const aTsText = screen.getByText('a.ts');
  expect(aTsText).toBeDefined();
});

test('opens the session an edit came from', async () => {
  const onOpenEdit = vi.fn();

  const files = [file];

  render(
    <EditedFileList
      files={files}
      projectPath="/repo"
      nowMs={NOW}
      onOpenEdit={onOpenEdit}
    />,
  );

  await userEvent.click(screen.getByText('a.ts'));
  const sessionButton = screen.getByRole('button', { name: /Login fix/v });
  expect(sessionButton).toHaveProperty('disabled', false);
  await userEvent.click(sessionButton);

  expect(onOpenEdit).toHaveBeenCalledWith(file.recent[0]);
});

test('offers no jump to a session when there is none to make', async () => {
  const files = [file];

  render(
    <EditedFileList
      files={files}
      projectPath="/repo"
      nowMs={NOW}
    />,
  );

  await userEvent.click(screen.getByText('a.ts'));

  const sessionButton = screen.getByRole('button', { name: /Login fix/v });
  expect(sessionButton).toHaveProperty('disabled', true);
});

test('opens the stored changes for the session that made them', async () => {
  let asked: object | undefined;
  const fetchMock = vi.fn((_name: RequestName, body: object) => {
    asked = body;

    const answer = {
      history: {
        path: '/repo/src/a.ts',
        versions: [{
          version: 1,
          savedMs: NOW,
          sizeBytes: 4,
        }],
      },
      diff: {
        version: 1,
        hunks: [{
          oldStart: 1,
          oldLines: 1,
          newStart: 1,
          newLines: 1,
          lines: ['+written'],
        }],
        firstRecorded: true,
      },
    };
    return Promise.resolve(answer);
  });

  stubRequests(fetchMock);

  const files = [file];

  render(
    <EditedFileList
      files={files}
      projectPath="/repo"
      nowMs={NOW}
      onOpenEdit={() => {
        return undefined;
      }}
    />,
  );

  await userEvent.click(screen.getByText('a.ts'));
  await userEvent.click(screen.getAllByLabelText('Show changes')[0] ?? document.body);

  await waitFor(() => {
    const rows = changedRows();
    expect(rows).toContain('+written');
  });

  expect(asked).toMatchObject({ sessionId: 's1' });

  const pickedButtons = screen.getAllByRole('button', {
    name: 'Show changes',
    pressed: true,
  });
  expect(pickedButtons).toHaveLength(1);
  const otherButtons = screen.getAllByRole('button', {
    name: 'Show changes',
    pressed: false,
  });
  expect(otherButtons).toHaveLength(1);

  await userEvent.click(screen.getAllByLabelText('Show changes')[0] ?? document.body);

  const laterRows = changedRows();
  expect(laterRows).not.toContain('+written');

  vi.unstubAllGlobals();
});
