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
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'model-auth-'));

  await mkdir(home, { recursive: true });

  return home;
};

describe('readModelAuth', () => {
  test('reports no model and no auth when Claude settings are absent', async () => {
    const home = await workspace();

    const modelAuth = await readModelAuth('claude', home);

    expect(modelAuth).toEqual({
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

    const modelAuth = await readModelAuth('claude', home);

    expect(modelAuth).toEqual({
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

    const modelAuth = await readModelAuth('claude', home);

    expect(modelAuth).toMatchObject({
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

    const modelAuth = await readModelAuth('claude', home);

    expect(modelAuth).toMatchObject({
      format: 'claude',
      authMethod: 'oauth',
    });
  });

  test('reads the model from Codex TOML config', async () => {
    const home = await workspace();

    await mkdir(join(home, '.codex'), { recursive: true });

    const path = [
      '[model]',
      'provider = "openai"',
      'model = "o4-mini"',
      '',
      '[mcp_servers.context7]',
      'command = "npx"',
    ].join('\n');
    await writeFile(join(home, '.codex', 'config.toml'), path);

    const modelAuth = await readModelAuth('codex', home);

    expect(modelAuth).toEqual({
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

    const modelAuth = await readModelAuth('codex', home);

    expect(modelAuth).toMatchObject({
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

    const modelAuth = await readModelAuth('codex', home);

    expect(modelAuth).toMatchObject({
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

    const modelAuth = await readModelAuth('claude', home);

    expect(modelAuth).toMatchObject({
      format: 'claude',
      authMethod: 'env',
    });
  });

  test('collapses to a format tag for a copilot-format agent', async () => {
    const home = await workspace();

    const modelAuth = await readModelAuth('copilot', home);

    expect(modelAuth).toEqual({
      format: 'copilot',
      model: undefined,
    });
  });

  test('collapses to a format tag for an antigravity-format agent', async () => {
    const home = await workspace();

    const modelAuth = await readModelAuth('antigravity', home);

    expect(modelAuth).toEqual({
      format: 'antigravity',
      model: undefined,
    });
  });

  test('collapses to a format tag for a cursor-format agent', async () => {
    const home = await workspace();

    const modelAuth = await readModelAuth('cursor', home);
    expect(modelAuth).toEqual({ format: 'cursor' });
  });
});
