import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  newDirWithSession,
  refusalsOf,
  stubAgentEnv,
} from '@mocks/endpointRequestFixtures';

import { handleProjectStats } from './statsEndpointUtils';

stubAgentEnv();

describe('handleProjectStats', () => {
  test('returns undefined stats for an empty project', async () => {
    const dir = await newDirWithSession();
    const json = await handleProjectStats(
      {
        projectId: 'ghost',
        agent: 'claude',
      },
      {
        claudeDir: dir,
        codexDir: dir,
      },
    );
    expect(json).toEqual({ stats: null });
  });

  test('aggregates stats for a real project', async () => {
    const dir = await newDirWithSession();
    const response = await handleProjectStats(
      {
        projectId: 'proj',
        agent: 'claude',
      },
      {
        claudeDir: dir,
        codexDir: dir,
      },
    );

    const json = JSON.stringify(response);
    expect(json).toContain('"inputTokens":3');
  });

  test('leaves out chats from before the asked days', async () => {
    const dir = await newDirWithSession();
    const deps = {
      claudeDir: dir,
      codexDir: dir,
    };
    const body = {
      projectId: 'proj',
      agent: 'claude',
    };
    const recent = await handleProjectStats({
      ...body,
      days: 1,
    }, deps);
    const invalid = await handleProjectStats({
      ...body,
      days: 0,
    }, deps);

    expect(recent.stats?.totals.sessions).toBe(0);
    expect(invalid.stats?.totals.sessions).toBe(1);
  });
});

describe('stats validation', () => {
  test('rejects stats requests without a projectId', async () => {
    const refusals = await refusalsOf([
      handleProjectStats({}),
    ]);

    expect(refusals).toHaveLength(1);
  });

  test('returns empty stats when a agent has no configured test path', async () => {
    const json = await handleProjectStats({
      projectId: 'p',
      agent: 'pi',
    }, {
      claudeDir: '/missing',
      codexDir: '/missing',
    });
    expect(json).toEqual({ stats: null });
  });

  test('routes Codex stats through the Codex history root', async () => {
    const json = await handleProjectStats({
      projectId: 'p',
      agent: 'codex',
    }, {
      claudeDir: '/missing-claude',
      codexDir: '/missing-codex',
    });
    expect(json).toEqual({ stats: null });
  });
});
