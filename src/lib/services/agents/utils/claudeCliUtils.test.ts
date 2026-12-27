import {
  chmod,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { runClaudeCli } from './claudeCliUtils';

afterEach(() => {
  vi.unstubAllEnvs();
});

const stubbedClaude = async (script: string): Promise<string> => {
  const tempDir = tmpdir();
  const bin = await mkdtemp(join(tempDir, 'claude-bin-'));
  const executable = join(bin, 'claude');

  await writeFile(executable, `#!/bin/sh\n${script}\n`);
  await chmod(executable, 0o755);

  return bin;
};

describe('runClaudeCli', () => {
  test('resolves the combined output when the cli exits cleanly', async () => {
    const bin = await stubbedClaude('echo installed');

    vi.stubEnv('PATH', bin);

    const claudeCli = runClaudeCli(['plugin', 'list'], { cwd: bin });

    await expect(claudeCli).resolves.toEqual({
      ok: true,
      output: 'installed',
    });
  });

  test('keeps stdout and stderr together when the cli exits non-zero', async () => {
    const bin = await stubbedClaude('echo partial\necho boom >&2\nexit 1');

    vi.stubEnv('PATH', bin);

    const claudeCli = runClaudeCli([
      'plugin',
      'enable',
      'x',
    ], { cwd: bin });

    await expect(claudeCli).resolves.toEqual({
      ok: false,
      output: 'partial\nboom',
    });
  });

  test('falls back to the exit status when the cli printed nothing', async () => {
    const bin = await stubbedClaude('exit 3');

    vi.stubEnv('PATH', bin);

    const result = await runClaudeCli(['plugin', 'list'], { cwd: bin });

    expect(result.ok).toBe(false);
    expect(result.output).toContain('Command failed');
  });

  test('skips empty and unusable path entries before the executable one', async () => {
    const bin = await stubbedClaude('echo found');
    const missing = join(tmpdir(), 'claude-absent');

    const path = [
      '',
      missing,
      bin,
    ].join(delimiter);
    vi.stubEnv('PATH', path);

    const claudeCli = runClaudeCli(['plugin', 'list'], { cwd: bin });

    await expect(claudeCli).resolves.toEqual({
      ok: true,
      output: 'found',
    });
  });

  test('reports a missing cli rather than spawning from the working directory', async () => {
    const tempDir = tmpdir();
    const empty = await mkdtemp(join(tempDir, 'claude-empty-'));

    vi.stubEnv('PATH', empty);

    const claudeCli = runClaudeCli(['plugin', 'list'], { cwd: empty });

    await expect(claudeCli).resolves.toEqual({
      ok: false,
      output: 'The claude CLI was not found on PATH.',
    });
  });

  test('reports a missing cli when the environment carries no PATH at all', async () => {
    const tempDir = tmpdir();
    const empty = await mkdtemp(join(tempDir, 'claude-nopath-'));

    vi.stubEnv('PATH', undefined);

    const claudeCli = runClaudeCli(['plugin', 'list'], { cwd: empty });

    await expect(claudeCli).resolves.toEqual({
      ok: false,
      output: 'The claude CLI was not found on PATH.',
    });
  });
});

describe('runClaudeCli for a sibling profile', () => {
  test('points the cli at the profile through CLAUDE_CONFIG_DIR', async () => {
    const bin = await stubbedClaude('echo "$CLAUDE_CONFIG_DIR"');

    vi.stubEnv('PATH', bin);

    const claudeCli = runClaudeCli(['plugin', 'list'], {
      cwd: bin,
      claudeDir: '/home/me/.claude-work',
    });

    await expect(claudeCli).resolves.toEqual({
      ok: true,
      output: '/home/me/.claude-work',
    });
  });
});
