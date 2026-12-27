import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from 'vitest';

import { readJsonFile } from './jsonFileUtils';

test('reads a JSON object and answers null for a missing or malformed file', async () => {
  const tempDir = tmpdir();
  const dir = await mkdtemp(join(tempDir, 'json-file-'));

  await writeFile(join(dir, 'ok.json'), '{"a":1}', 'utf8');
  await writeFile(join(dir, 'bad.json'), '{', 'utf8');

  const jsonFile = await readJsonFile(join(dir, 'ok.json'));
  expect(jsonFile).toEqual({ a: 1 });
  const badJsonJsonFile = await readJsonFile(join(dir, 'bad.json'));
  expect(badJsonJsonFile).toBeNull();
  const missingJsonJsonFile = await readJsonFile(join(dir, 'missing.json'));
  expect(missingJsonJsonFile).toBeNull();
});
