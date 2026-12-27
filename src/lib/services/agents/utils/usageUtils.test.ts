import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { readModelCosts, readProjectTrust } from './usageUtils';

const homeWith = async (config: object): Promise<string> => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'usage-'));

  await writeFile(join(home, '.claude.json'), JSON.stringify(config));

  return home;
};

describe('readModelCosts', () => {
  test('sums what every project billed, per model as Claude Code names it', async () => {
    const home = await homeWith({
      projects: {
        '/repo/alpha': {
          lastModelUsage: {
            'claude-opus-5[1m]': {
              inputTokens: 10,
              outputTokens: 5,
              cacheReadInputTokens: 800,
              cacheCreationInputTokens: 185,
              costUSD: 2,
            },
          },
        },
        '/repo/beta': {
          lastModelUsage: {
            'claude-opus-5[1m]': {
              inputTokens: 1000,
              outputTokens: 0,
              costUSD: 3,
            },
            'claude-sonnet-5': {
              inputTokens: 500,
              outputTokens: 0,
              costUSD: 1,
            },
          },
        },
      },
    });

    const modelCosts = await readModelCosts(home);

    expect(modelCosts).toEqual(new Map([
      ['claude-opus-5[1m]', {
        costUsd: 5,
        billedTokens: 2000,
      }],
      ['claude-sonnet-5', {
        costUsd: 1,
        billedTokens: 500,
      }],
    ]));
  });

  test('is empty when the config records no projects at all', async () => {
    const secondHomeWith = await homeWith({});
    const modelCosts = await readModelCosts(secondHomeWith);
    expect(modelCosts).toEqual(new Map());
  });

  test('is empty when the config is absent or unreadable', async () => {
    const tempDir = tmpdir();
    const missing = await mkdtemp(join(tempDir, 'usage-empty-'));
    const secondTempDir = tmpdir();
    const broken = await mkdtemp(join(secondTempDir, 'usage-broken-'));

    await writeFile(join(broken, '.claude.json'), '{ truncated');

    const modelCosts = await readModelCosts(missing);
    expect(modelCosts).toEqual(new Map());
    const secondModelCosts = await readModelCosts(broken);
    expect(secondModelCosts).toEqual(new Map());
  });

  test('is empty when no project records model usage, entry-shaped or not', async () => {
    const home = await homeWith({
      projects: {
        '/repo/alpha': {},
        '/repo/beta': { lastModelUsage: { broken: 'text' } },
        '/repo/gamma': 'not an entry',
      },
    });

    const modelCosts = await readModelCosts(home);
    expect(modelCosts).toEqual(new Map());
  });
});

test.each([
  {},
  { projects: {} },
  { projects: { '/elsewhere': 'text' } },
])(
  'claims no trust for a project Claude Code has never opened',
  async (config) => {
    const secondHomeWith = await homeWith(config);
    const projectTrust = await readProjectTrust('/elsewhere', secondHomeWith);

    expect(projectTrust).toEqual({
      known: false,
      trusted: false,
      onboarded: false,
    });
  },
);

test('reads the trust Claude Code recorded for a project', async () => {
  const home = await homeWith({
    projects: {
      '/repo': {
        hasTrustDialogAccepted: true,
        hasCompletedProjectOnboarding: false,
      },
    },
  });

  const projectTrust = await readProjectTrust('/repo', home);

  expect(projectTrust).toEqual({
    known: true,
    trusted: true,
    onboarded: false,
  });
});
