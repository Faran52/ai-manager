import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  vi,
} from 'vitest';

import { RequestError } from '@lib/apis/apiHandler';

import type { RawHistoryLine } from '@services/history/historyService';

/*
 * Every endpoint suite has to be pinned to a temp home, or a reader resolves
 * the developer's own agent roots and the run passes or fails on whatever
 * history that machine happens to hold.
 */
export const stubAgentEnv = (): void => {
  beforeEach(() => {
    vi.stubEnv('XDG_DATA_HOME', tmpdir());
    vi.stubEnv('XDG_CONFIG_HOME', tmpdir());
    vi.stubEnv('CLAUDE_CONFIG_DIR', '');
    vi.stubEnv('CODEX_HOME', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });
};

// The reason each attempt was refused, failing on one that was not refused at all.
export const refusalsOf = async (attempts: readonly Promise<object>[]): Promise<readonly string[]> => {
  const outcomes = await Promise.allSettled(attempts);

  return outcomes
    .map((outcome) => {
      if (outcome.status === 'fulfilled' || !(outcome.reason instanceof RequestError)) {
        throw new Error('an attempt was not refused');
      }

      return outcome.reason.message;
    });
};

// A Claude root holding one project with one two-turn transcript, which is the
// smallest history every read endpoint can be asked a real question about.
export const newDirWithSession = async (): Promise<string> => {
  const tempDir = tmpdir();
  const dir = await mkdtemp(join(tempDir, 'api-'));
  const projectDir = join(dir, 'projects', 'proj');

  await mkdir(projectDir, { recursive: true });

  const lines: readonly RawHistoryLine[] = [
    {
      type: 'user',
      uuid: 'u1',
      timestamp: '2026-06-01T10:00:00Z',
      message: {
        role: 'user',
        content: 'find the needle',
      },
    },
    {
      type: 'assistant',
      uuid: 'a1',
      timestamp: '2026-06-01T10:00:10Z',
      message: {
        role: 'assistant',
        model: 'm1',
        usage: {
          input_tokens: 3,
          output_tokens: 4,
        },
        content: [{
          type: 'text',
          text: 'done',
        }],
      },
    },
  ];

  await writeFile(join(projectDir, 's.jsonl'), lines
    .map((line) => {
      return JSON.stringify(line);
    })
    .join('\n'), 'utf8');

  return dir;
};
