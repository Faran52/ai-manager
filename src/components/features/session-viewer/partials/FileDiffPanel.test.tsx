import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { parseJsonContainer } from '@utils/jsonUtils';

import { FileDiffPanel } from './FileDiffPanel';

import type { FileHistoryResponse } from '@lib/apis/contracts';
import type { FileVersion } from '@services/file-history/fileHistoryService';

const version = (number: number): FileVersion => {
  const fileVersion: FileVersion = {
    version: number,
    savedMs: number,
    sizeBytes: 10,
  };
  return fileVersion;
};

const hunk = {
  oldStart: 1,
  oldLines: 2,
  newStart: 1,
  newLines: 2,
  lines: [
    ' kept',
    '-gone',
    '+added',
  ],
};

const respond = (body: FileHistoryResponse): typeof fetch => {
  return vi.fn(() => {
    const secondBody = Response.json(body);
    return Promise.resolve(secondBody);
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const panel = (): ReturnType<typeof render> => {
  return render(<FileDiffPanel sessionId="s1" path="/repo/a.ts" />);
};

test('shows the change a version made against the one before it', async () => {
  vi.stubGlobal('fetch', respond({
    history: {
      path: '/repo/a.ts',
      versions: [version(1), version(2)],
    },
    diff: {
      version: 2,
      hunks: [hunk],
      firstRecorded: false,
    },
  }));

  panel();

  const goneText = await screen.findByText('-gone');
  expect(goneText).toBeDefined();
  const addedText = screen.getByText('+added');
  expect(addedText).toBeDefined();
  const v2Button = screen.getByRole('button', { name: 'v2' });
  expect(v2Button).toBeDefined();
  const nothingIsStoredText = screen.queryByText('Nothing is stored from before this change.');
  expect(nothingIsStoredText).toBeNull();
});

test('warns that the oldest version has nothing to compare against', async () => {
  vi.stubGlobal('fetch', respond({
    history: {
      path: '/repo/a.ts',
      versions: [version(1)],
    },
    diff: {
      version: 1,
      hunks: [hunk],
      firstRecorded: true,
    },
  }));

  panel();

  const nothingIsStoredText = await screen.findByText('Nothing is stored from before this change.');
  expect(nothingIsStoredText).toBeDefined();
});

test('asks for the version the reader picked', async () => {
  const asked: string[] = [];

  vi.stubGlobal('fetch', vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
    asked.push(typeof init?.body === 'string' ? init.body : '{}');

    const body = Response.json({
      history: {
        path: '/repo/a.ts',
        versions: [version(1), version(2)],
      },
      diff: {
        version: 2,
        hunks: [hunk],
        firstRecorded: false,
      },
    });
    return Promise.resolve(body);
  }));

  panel();

  const v1Button = await screen.findByRole('button', { name: 'v1' });
  await userEvent.click(v1Button);

  await waitFor(() => {
    expect(asked).toHaveLength(2);
  });

  const jsonContainer = parseJsonContainer(asked[1] ?? '{}');
  expect(jsonContainer).toMatchObject({ version: 1 });
});

test('says when a session kept no snapshots of the file', async () => {
  vi.stubGlobal('fetch', respond({
    history: {
      path: '/repo/a.ts',
      versions: [],
    },
    diff: null,
  }));

  panel();

  const noFileSnapshotsText = await screen.findByText('No file snapshots were kept for this session.');
  expect(noFileSnapshotsText).toBeDefined();
});

test('reports a failure to read the stored changes', async () => {
  vi.stubGlobal('fetch', vi.fn(() => {
    const error = new Error('offline');
    return Promise.reject(error);
  }));

  panel();

  const theStoredChangesText = await screen.findByText('The stored changes could not be read.');
  expect(theStoredChangesText).toBeDefined();
});

test('says so when two snapshots either side of a change are identical', async () => {
  vi.stubGlobal('fetch', respond({
    history: {
      path: '/repo/a.ts',
      versions: [version(1), version(2)],
    },
    diff: {
      version: 2,
      hunks: [],
      firstRecorded: false,
    },
  }));

  panel();

  const theSnapshotsEitherText = await screen.findByText('The snapshots either side of this change are identical.');

  expect(theSnapshotsEitherText)
    .toBeDefined();
});
