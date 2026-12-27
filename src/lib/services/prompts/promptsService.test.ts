import {
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { forgetSessionPrompts } from './promptsService';

describe('forgetSessionPrompts', () => {
  const emptyHome = async (): Promise<string> => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'forget-'));

    await mkdir(join(home, '.claude'), { recursive: true });

    return home;
  };

  test('removes one session and leaves everything else as it was', async () => {
    const home = await emptyHome();
    const path = join(home, '.claude', 'history.jsonl');
    const lines = [
      JSON.stringify({
        display: 'kept one',
        project: '/repo',
        sessionId: 'keep',
        timestamp: 3,
      }),
      'not json at all',
      '{"sessionId":"drop"}',
      JSON.stringify({
        display: 'goes',
        project: '/repo',
        sessionId: 'drop',
        timestamp: 2,
      }),
      JSON.stringify({
        display: 'kept two',
        project: '/repo',
        sessionId: 'keep',
        timestamp: 1,
      }),
    ];

    await writeFile(path, lines.join('\n'), 'utf8');

    const dropForgetSessionPrompts = await forgetSessionPrompts('drop', home);
    expect(dropForgetSessionPrompts).toBe(1);

    const file = (await readFile(path, 'utf8'));
    const parts = file.split('\n');

    expect(parts).toEqual([
      lines[0],
      'not json at all',
      '{"sessionId":"drop"}',
      lines[4],
    ]);
  });

  test('changes nothing when the session left no prompts', async () => {
    const home = await emptyHome();
    const path = join(home, '.claude', 'history.jsonl');
    const line = JSON.stringify({
      display: 'kept',
      project: '/repo',
      sessionId: 'keep',
      timestamp: 1,
    });

    await writeFile(path, line, 'utf8');

    const absentForgetSessionPrompts = await forgetSessionPrompts('absent', home);
    expect(absentForgetSessionPrompts).toBe(0);
    const file = await readFile(path, 'utf8');
    expect(file).toBe(line);
  });

  test('does nothing where no record was ever kept', async () => {
    const tempDir = tmpdir();
    const noHistoryMkdtemp = await mkdtemp(join(tempDir, 'no-history-'));
    const anyForgetSessionPrompts = await forgetSessionPrompts('any', noHistoryMkdtemp);
    expect(anyForgetSessionPrompts).toBe(0);
  });
});
