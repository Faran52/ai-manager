import {
  mkdir,
  mkdtemp,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from 'vitest';

import { listCursorSessions, loadCursorEntries } from './cursorStoreUtils';
import {
  listCursorTranscripts,
  loadCursorTranscript,
  parseCursorTranscript,
} from './cursorTranscriptUtils';

import type { JsonValue } from '@utils/jsonUtils';

const STAMP = Date.parse('2026-01-01T00:00:00Z');

const line = (role: string, content: JsonValue): string => {
  return JSON.stringify({
    role,
    message: { content },
  });
};

const text = (value: string): Record<string, string> => {
  const lookup: Record<string, string> = {
    type: 'text',
    text: value,
  };
  return lookup;
};

const transcriptAt = async (root: string, id: string, content: string): Promise<string> => {
  const folder = join(root, 'projects', 'repo-app', 'agent-transcripts', id);
  const file = join(folder, `${id}.jsonl`);

  await mkdir(folder, { recursive: true });
  await writeFile(file, content);
  await utimes(file, STAMP / 1000, STAMP / 1000);

  return file;
};

test('reads turns and maps tool names and arguments onto the shared set', () => {
  const path = [
    line('user', [text('<user_query>\nFix it\n</user_query>')]),
    line('assistant', [
      text('On it'),
      {
        type: 'tool_use',
        name: 'Shell',
        input: { command: 'ls' },
      },
      {
        type: 'tool_use',
        name: 'Write',
        input: {
          path: '/repo/a.ts',
          contents: 'x',
        },
      },
      {
        type: 'tool_use',
        name: 'Later',
      },
      { type: 'tool_use' },
      { type: 'image' },
    ]),
  ].join('\n');
  const entries = parseCursorTranscript(path, STAMP);

  expect(entries).toMatchObject([
    {
      kind: 'user',
      text: 'Fix it',
      timestamp: '2026-01-01T00:00:00.000Z',
    },
    {
      kind: 'assistant',
      blocks: [
        { blockType: 'text' },
        {
          call: {
            id: 'entry-1-1',
            name: 'Bash',
            input: {
              kind: 'bash',
              command: 'ls',
            },
          },
        },
        {
          call: {
            name: 'Write',
            input: {
              path: '/repo/a.ts',
              content: 'x',
            },
          },
        },
        { call: { name: 'Later' } },
      ],
    },
  ]);
});

test('skips turns with nothing to show', () => {
  const path = [
    '{ truncated',
    line('user', 'not a list'),
    line('user', []),
    line('user', [{ type: 'image' }]),
    line('assistant', []),
    line('system', [text('hidden')]),
  ].join('\n');
  const cursorTranscript = parseCursorTranscript(path, STAMP);
  expect(cursorTranscript).toEqual([]);
});

test('lists each transcript once, under the project folder it sits in', async () => {
  const tempDir = tmpdir();
  const root = await mkdtemp(join(tempDir, 'cursor-transcripts-'));
  const file = await transcriptAt(root, 'one', line('user', [text('Hello')]));

  await transcriptAt(root, 'empty', '');
  await transcriptAt(root, 'silent', line('assistant', [text('Unprompted')]));
  await writeFile(join(root, 'projects', 'repo-app', 'agent-transcripts', 'one', 'other.jsonl'), '');

  const sessions = await listCursorTranscripts([root]);

  expect(sessions).toHaveLength(2);

  const match = sessions
    .find((session) => {
      return session.id === 'one';
    });

  expect(match).toMatchObject({
    filePath: file,
    projectId: 'repo-app',
    preview: 'Hello',
    messageCount: 1,
    lastTimestampMs: STAMP,
  });

  expect(sessions
    .find((session) => {
      return session.id === 'silent';
    })?.preview).toBeUndefined();

  const cursorSessions = await listCursorSessions([root], 'repo-app');
  expect(cursorSessions).toHaveLength(2);
  const cursorEntries = await loadCursorEntries(file, [root]);
  expect(cursorEntries).toHaveLength(1);
  const secondCursorEntries = await loadCursorEntries(file, [join(root, 'elsewhere')]);
  expect(secondCursorEntries).toBeUndefined();
});

test('reports nothing for a transcript that is gone', async () => {
  const cursorTranscript = loadCursorTranscript('/missing.jsonl');
  await expect(cursorTranscript).resolves.toBeUndefined();
});
