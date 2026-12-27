import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  jsonOf,
  post,
  stubAgentEnv,
} from '@mocks/endpointRequestFixtures';

import { hasScopes } from '../constants';

import { handleReadSettings, handleWriteSettings } from './settingsEndpointUtils';

stubAgentEnv();

describe('settings endpoints', () => {
  const emptyPatch = {
    permissions: {
      allow: [],
      deny: [],
      ask: [],
      additionalDirectories: [],
    },
    env: [],
  };

  test('reads every scope and writes one back', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'settings-api-home-'));
    const secondTempDir = tmpdir();
    const project = await mkdtemp(join(secondTempDir, 'settings-api-project-'));

    const readSettings = await handleReadSettings(post({ projectPath: project }), { home });
    const json = await jsonOf(readSettings);

    expect(json)
      .toMatchObject({ scopes: [
        { scope: 'user' },
        { scope: 'project' },
        { scope: 'local' },
      ] });

    const codexReadSettings = await handleReadSettings(post({
      projectPath: project,
      agent: 'codex',
    }), { home });
    const codexJson = await jsonOf(codexReadSettings);
    expect(codexJson).toMatchObject({ scopes: [{ editable: false }] });

    const nonsenseReadSettings = (await handleReadSettings(post({
      projectPath: project,
      agent: 'nonsense',
    }), { home }));
    expect(nonsenseReadSettings.status).toBe(400);

    const written = await handleWriteSettings(post({
      projectPath: project,
      scope: 'project',
      patch: {
        ...emptyPatch,
        permissions: {
          ...emptyPatch.permissions,
          allow: ['Bash(ls:*)'],
        },
        env: [{
          name: 'A',
          value: 'b',
        }],
      },
    }), { home });

    expect(written.status).toBe(200);

    const secondJson = await jsonOf(written);

    expect(secondJson).toMatchObject({
      scope: {
        scope: 'project',
        exists: true,
        permissions: { allow: ['Bash(ls:*)'] },
      },
    });
  });

  test('rejects malformed settings requests', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'settings-api-bad-'));

    const readSettings = (await handleReadSettings(post({}), { home }));
    expect(readSettings.status).toBe(400);
    const nonsenseReadSettings = (await handleReadSettings(post('nonsense'), { home }));
    expect(nonsenseReadSettings.status).toBe(400);
    const writeSettings = (await handleWriteSettings(post('nonsense'), { home }));
    expect(writeSettings.status).toBe(400);

    const repoWriteSettings = (await handleWriteSettings(post({
      projectPath: '/repo',
      scope: 'global',
      patch: emptyPatch,
    }), { home }));
    expect(repoWriteSettings.status).toBe(400);

    const withoutEnv = await handleWriteSettings(post({
      projectPath: '/repo',
      scope: 'user',
      patch: { permissions: emptyPatch.permissions },
    }), { home });

    expect(withoutEnv.status).toBe(400);

    const secondWriteSettings = (await handleWriteSettings(post({
      projectPath: '/repo',
      scope: 'user',
      patch: { env: [] },
    }), { home }));
    expect(secondWriteSettings.status).toBe(400);

    const thirdWriteSettings = (await handleWriteSettings(post({
      projectPath: '/repo',
      scope: 'user',
      patch: {
        permissions: {
          allow: [7],
          deny: [],
          ask: [],
          additionalDirectories: [],
        },
        env: [],
      },
    }), { home }));
    expect(thirdWriteSettings.status).toBe(400);

    const fourthWriteSettings = (await handleWriteSettings(post({
      projectPath: '/repo',
      scope: 'user',
      patch: {
        ...emptyPatch,
        env: [{ name: 'A' }],
      },
    }), { home }));
    expect(fourthWriteSettings.status).toBe(400);

    const fifthWriteSettings = (await handleWriteSettings(post({
      projectPath: '/repo',
      scope: 'user',
      patch: 'nope',
    }), { home }));
    expect(fifthWriteSettings.status).toBe(400);
  });

  test('refuses a project write that names no project', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'settings-api-noproject-'));

    const writeSettings = (await handleWriteSettings(post({
      projectPath: '',
      scope: 'project',
      patch: emptyPatch,
    }), { home }));
    expect(writeSettings.status).toBe(400);
  });
});

describe('Claude profiles on the settings endpoint', () => {
  test('reads a named profile config dir, and refuses a profile that is not text', async () => {
    const tempDir = tmpdir();
    const project = await mkdtemp(join(tempDir, 'profile-project-'));
    const secondTempDir = tmpdir();
    const home = await mkdtemp(join(secondTempDir, 'profile-home-'));
    const personal = join(home, '.claude-personal');

    await mkdir(join(home, '.claude'), { recursive: true });
    await mkdir(personal, { recursive: true });

    const readSettings = await handleReadSettings(post({
      projectPath: project,
      profile: 'Personal',
    }), { home });
    const body = await jsonOf(readSettings);

    if (body == null || !hasScopes(body)) {
      throw new Error('the settings read answered without scopes');
    }

    expect(body.scopes[0]?.path).toBe(join(personal, 'settings.json'));

    const secondReadSettings = (await handleReadSettings(post({
      projectPath: project,
      profile: 7,
    }), { home }));
    expect(secondReadSettings.status).toBe(400);
  });
});
