import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  refusalsOf,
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

    const readSettings = await handleReadSettings({ projectPath: project }, { home });
    const json = readSettings;

    expect(json)
      .toMatchObject({ scopes: [
        { scope: 'user' },
        { scope: 'project' },
        { scope: 'local' },
      ] });

    const codexReadSettings = await handleReadSettings({
      projectPath: project,
      agent: 'codex',
    }, { home });
    const codexJson = codexReadSettings;
    expect(codexJson).toMatchObject({ scopes: [{ editable: false }] });

    const refusals = await refusalsOf([
      handleReadSettings({
        projectPath: project,
        agent: 'nonsense',
      }, { home }),
    ]);

    expect(refusals).toHaveLength(1);

    const written = await handleWriteSettings({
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
    }, { home });

    const secondJson = written;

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

    const refusals = await refusalsOf([
      handleReadSettings({}, { home }),
      handleWriteSettings({
        projectPath: '/repo',
        scope: 'global',
        patch: emptyPatch,
      }, { home }),
      handleWriteSettings({
        projectPath: '/repo',
        scope: 'user',
        patch: { permissions: emptyPatch.permissions },
      }, { home }),
      handleWriteSettings({
        projectPath: '/repo',
        scope: 'user',
        patch: { env: [] },
      }, { home }),
      handleWriteSettings({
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
      }, { home }),
      handleWriteSettings({
        projectPath: '/repo',
        scope: 'user',
        patch: {
          ...emptyPatch,
          env: [{ name: 'A' }],
        },
      }, { home }),
      handleWriteSettings({
        projectPath: '/repo',
        scope: 'user',
        patch: 'nope',
      }, { home }),
    ]);

    expect(refusals).toHaveLength(7);
  });

  test('refuses a project write that names no project', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'settings-api-noproject-'));

    const refusals = await refusalsOf([
      handleWriteSettings({
        projectPath: '',
        scope: 'project',
        patch: emptyPatch,
      }, { home }),
    ]);

    expect(refusals).toHaveLength(1);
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

    const readSettings = await handleReadSettings({
      projectPath: project,
      profile: 'Personal',
    }, { home });
    const body = readSettings;

    if (!hasScopes(body)) {
      throw new Error('the settings read answered without scopes');
    }

    expect(body.scopes[0]?.path).toBe(join(personal, 'settings.json'));

    const refusals = await refusalsOf([
      handleReadSettings({
        projectPath: project,
        profile: 7,
      }, { home }),
    ]);

    expect(refusals).toHaveLength(1);
  });
});
