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
  return {
    type: 'text',
    text: value,
  };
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
  const entries = parseCursorTranscript([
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
  ].join('\n'), STAMP);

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
  expect(parseCursorTranscript([
    '{ truncated',
    line('user', 'not a list'),
    line('user', []),
    line('user', [{ type: 'image' }]),
    line('assistant', []),
    line('system', [text('hidden')]),
  ].join('\n'), STAMP)).toEqual([]);
});

test('lists each transcript once, under the project folder it sits in', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cursor-transcripts-'));
  const file = await transcriptAt(root, 'one', line('user', [text('Hello')]));

  await transcriptAt(root, 'empty', '');
  await transcriptAt(root, 'silent', line('assistant', [text('Unprompted')]));
  await writeFile(join(root, 'projects', 'repo-app', 'agent-transcripts', 'one', 'other.jsonl'), '');

  const sessions = await listCursorTranscripts([root]);

  expect(sessions).toHaveLength(2);
  expect(sessions.find((session) => {
    return session.id === 'one';
  })).toMatchObject({
    filePath: file,
    projectId: 'repo-app',
    preview: 'Hello',
    messageCount: 1,
    lastTimestampMs: STAMP,
  });
  expect(sessions.find((session) => {
    return session.id === 'silent';
  })?.preview).toBeUndefined();
  expect(await listCursorSessions([root], 'repo-app')).toHaveLength(2);
  expect(await loadCursorEntries(file, [root])).toHaveLength(1);
  expect(await loadCursorEntries(file, [join(root, 'elsewhere')])).toBeUndefined();
});

test('reports nothing for a transcript that is gone', async () => {
  await expect(loadCursorTranscript('/missing.jsonl')).resolves.toBeUndefined();
});
