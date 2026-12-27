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

import { resolveBinary, runBinary } from './binaryUtils';

afterEach(() => {
  vi.unstubAllEnvs();
});

const TIMEOUT_MS = 10_000;

const stubbedBinary = async (name: string, script: string): Promise<string> => {
  const tempDir = tmpdir();
  const bin = await mkdtemp(join(tempDir, 'binary-'));
  const executable = join(bin, name);

  await writeFile(executable, `#!/bin/sh\n${script}\n`);
  await chmod(executable, 0o755);

  return bin;
};

describe('resolveBinary', () => {
  test('finds a binary on PATH and skips empty or unusable entries before it', async () => {
    const bin = await stubbedBinary('tool', 'echo found');
    const missing = join(tmpdir(), 'binary-absent');

    const path = [
      '',
      missing,
      bin,
    ].join(delimiter);
    vi.stubEnv('PATH', path);

    const binary = resolveBinary('tool');
    await expect(binary).resolves.toBe(join(bin, 'tool'));
  });

  test('reports nothing when the binary is on no PATH entry', async () => {
    const tempDir = tmpdir();
    const empty = await mkdtemp(join(tempDir, 'binary-empty-'));

    vi.stubEnv('PATH', empty);

    const binary = resolveBinary('tool');
    await expect(binary).resolves.toBeUndefined();
  });

  test('reports nothing when the environment carries no PATH at all', async () => {
    vi.stubEnv('PATH', undefined);

    const binary = resolveBinary('tool');
    await expect(binary).resolves.toBeUndefined();
  });
});

describe('runBinary', () => {
  test('resolves the combined output when the process exits cleanly', async () => {
    const bin = await stubbedBinary('tool', 'echo installed');

    const binary = runBinary(join(bin, 'tool'), [], { timeoutMs: TIMEOUT_MS });

    await expect(binary).resolves.toEqual({
      ok: true,
      output: 'installed',
    });
  });

  test('keeps stdout and stderr together when the process exits non-zero', async () => {
    const bin = await stubbedBinary('tool', 'echo partial\necho boom >&2\nexit 1');

    const binary = runBinary(join(bin, 'tool'), [], { timeoutMs: TIMEOUT_MS });

    await expect(binary).resolves.toEqual({
      ok: false,
      output: 'partial\nboom',
    });
  });

  test('falls back to the exit status when the process printed nothing', async () => {
    const bin = await stubbedBinary('tool', 'exit 3');

    const result = await runBinary(join(bin, 'tool'), [], { timeoutMs: TIMEOUT_MS });

    expect(result.ok).toBe(false);
    expect(result.output).toContain('Command failed');
  });

  test('runs in the given working directory', async () => {
    const bin = await stubbedBinary('tool', 'pwd');
    const tempDir = tmpdir();
    const cwd = await mkdtemp(join(tempDir, 'binary-cwd-'));

    const result = await runBinary(join(bin, 'tool'), [], {
      cwd,
      timeoutMs: TIMEOUT_MS,
    });

    expect(result.ok).toBe(true);

    expect(result.output).toContain(cwd
      .split('/')
      .at(-1) ?? cwd);
  });
});

describe('runBinary environment', () => {
  test('lays the given variables over the inherited environment', async () => {
    const bin = await stubbedBinary('tool', 'echo "$CLAUDE_CONFIG_DIR"');

    const binary = runBinary(join(bin, 'tool'), [], {
      env: { CLAUDE_CONFIG_DIR: '/home/me/.claude-personal' },
      timeoutMs: TIMEOUT_MS,
    });

    await expect(binary).resolves.toEqual({
      ok: true,
      output: '/home/me/.claude-personal',
    });
  });
});
