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

import {
  jsonOf,
  post,
  stubAgentEnv,
} from '@mocks/endpointRequestFixtures';

import { handleReclaimStorage, handleStorageReport } from './storageEndpointUtils';

stubAgentEnv();

describe('storage reclaim endpoint', () => {
  test('removes rebuildable working files and reports what it freed', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'reclaim-api-'));
    const cache = join(home, '.claude', 'cache');

    await mkdir(cache, { recursive: true });
    await writeFile(join(cache, 'blob'), 'x'.repeat(500), 'utf8');

    const response = await handleReclaimStorage(post({ paths: [cache] }), { home });

    expect(response.status).toBe(200);

    const json = await jsonOf(response);

    expect(json).toMatchObject({
      result: {
        removed: [cache],
        freedBytes: 500,
        refused: [],
      },
    });
  });

  test('refuses anything that is not rebuildable', async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'reclaim-api-'));
    const projects = join(home, '.claude', 'projects');

    await mkdir(projects, { recursive: true });
    await writeFile(join(projects, 'a.jsonl'), 'kept', 'utf8');

    const reclaimStorage = await handleReclaimStorage(post({ paths: [projects] }), { home });
    const json = await jsonOf(reclaimStorage);

    expect(json)
      .toMatchObject({ result: { refused: [projects] } });
  });

  test('falls back to the real home when none is given', async () => {
    const response = await handleReclaimStorage(post({ paths: ['/definitely/not/a/cache'] }));

    expect(response.status).toBe(200);

    const json = await jsonOf(response);

    expect(json).toMatchObject({
      result: {
        removed: [],
        refused: ['/definitely/not/a/cache'],
      },
    });
  });

  test('rejects a request that names no paths', async () => {
    const reclaimStorage = (await handleReclaimStorage(post({})));
    expect(reclaimStorage.status).toBe(400);
    const secondReclaimStorage = (await handleReclaimStorage(post({ paths: [] })));
    expect(secondReclaimStorage.status).toBe(400);
    const thirdReclaimStorage = (await handleReclaimStorage(post({ paths: [4] })));
    expect(thirdReclaimStorage.status).toBe(400);
    const nonsenseReclaimStorage = (await handleReclaimStorage(post('nonsense')));
    expect(nonsenseReclaimStorage.status).toBe(400);
  });
});

describe('storage endpoint', () => {
  test('reports what the agents hold', { timeout: 30_000 }, async () => {
    const tempDir = tmpdir();
    const home = await mkdtemp(join(tempDir, 'storage-api-'));

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'big.jsonl'), 'x'.repeat(500), 'utf8');

    const response = await handleStorageReport({ home });

    expect(response.status).toBe(200);
    const json = await jsonOf(response);
    expect(json).toMatchObject({ agents: [{ agent: 'claude' }] });
  });

  test('measures the real home when the caller names none', { timeout: 30_000 }, async () => {
    const response = await handleStorageReport();

    expect(response.status).toBe(200);
  });
});
