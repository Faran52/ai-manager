import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { readModelAuth } from './modelAuthUtils';

const workspace = async (): Promise<string> => {
  const home = await mkdtemp(join(tmpdir(), 'model-auth-'));

  await mkdir(home, { recursive: true });

  return home;
};

describe('readModelAuth', () => {
  test('reports no model and no auth when Claude settings are absent', async () => {
    const home = await workspace();

    expect(await readModelAuth('claude', home)).toEqual({
      format: 'claude',
      model: undefined,
      authMethod: 'none',
    });
  });

  test('reads the model from Claude settings', async () => {
    const home = await workspace();

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      model: 'claude-sonnet-4-20250514',
    }));

    expect(await readModelAuth('claude', home)).toEqual({
      format: 'claude',
      model: 'claude-sonnet-4-20250514',
      authMethod: 'none',
    });
  });

  test('detects API key auth from Claude settings env', async () => {
    const home = await workspace();

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      env: { ANTHROPIC_API_KEY: 'sk-ant-...' },
    }));

    expect(await readModelAuth('claude', home)).toMatchObject({
      format: 'claude',
      authMethod: 'api-key',
    });
  });

  test('detects OAuth auth from Claude settings env', async () => {
    const home = await workspace();

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      env: { ANTHROPIC_AUTH_TOKEN: 'oauth-token' },
    }));

    expect(await readModelAuth('claude', home)).toMatchObject({
      format: 'claude',
      authMethod: 'oauth',
    });
  });

  test('reads the model from Codex TOML config', async () => {
    const home = await workspace();

    await mkdir(join(home, '.codex'), { recursive: true });
    await writeFile(join(home, '.codex', 'config.toml'), [
      '[model]',
      'provider = "openai"',
      'model = "o4-mini"',
      '',
      '[mcp_servers.context7]',
      'command = "npx"',
    ].join('\n'));

    expect(await readModelAuth('codex', home)).toEqual({
      format: 'codex',
      model: 'o4-mini',
      provider: 'openai',
      authMethod: 'none',
    });
  });

  test('detects OAuth auth from Codex tokens file', async () => {
    const home = await workspace();

    await mkdir(join(home, '.codex'), { recursive: true });
    await writeFile(join(home, '.codex', 'auth.json'), JSON.stringify({
      tokens: { access_token: 'xyz' },
    }));

    expect(await readModelAuth('codex', home)).toMatchObject({
      format: 'codex',
      authMethod: 'oauth',
    });
  });

  test('falls back to api-key auth when Codex auth file has no tokens', async () => {
    const home = await workspace();

    await mkdir(join(home, '.codex'), { recursive: true });
    await writeFile(join(home, '.codex', 'auth.json'), JSON.stringify({
      OPENAI_API_KEY: 'sk-...',
    }));

    expect(await readModelAuth('codex', home)).toMatchObject({
      format: 'codex',
      authMethod: 'api-key',
    });
  });

  test('reports env auth when Claude settings carry unknown env vars', async () => {
    const home = await workspace();

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      env: { SOME_VAR: 'value' },
    }));

    expect(await readModelAuth('claude', home)).toMatchObject({
      format: 'claude',
      authMethod: 'env',
    });
  });

  test('collapses to a format tag for a copilot-format agent', async () => {
    const home = await workspace();

    expect(await readModelAuth('copilot', home)).toEqual({
      format: 'copilot',
      model: undefined,
    });
  });

  test('collapses to a format tag for an antigravity-format agent', async () => {
    const home = await workspace();

    expect(await readModelAuth('antigravity', home)).toEqual({
      format: 'antigravity',
      model: undefined,
    });
  });

  test('collapses to a format tag for a cursor-format agent', async () => {
    const home = await workspace();

    expect(await readModelAuth('cursor', home)).toEqual({ format: 'cursor' });
  });
});
