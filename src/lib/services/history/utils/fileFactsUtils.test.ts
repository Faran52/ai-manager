import {
  mkdtemp,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { fileFactsStore } from './fileFactsUtils';

interface Measured {
  readonly length: number;
}

interface Counter {
  readonly derive: (content: string) => Measured;
  readonly reads: () => number;
}

const newFile = async (content: string): Promise<string> => {
  const tempDir = tmpdir();
  const dir = await mkdtemp(join(tempDir, 'file-facts-'));
  const path = join(dir, 'session.jsonl');

  await writeFile(path, content, 'utf8');

  return path;
};

const counter = (): Counter => {
  let reads = 0;

  const secondCounter: Counter = {
    derive: (content) => {
      reads += 1;

      const derive = { length: content.length };
      return derive;
    },
    reads: () => {
      return reads;
    },
  };
  return secondCounter;
};

describe('fileFactsStore', () => {
  test('reads a file once while it stays as it was', async () => {
    const store = fileFactsStore<Measured>(8);
    const path = await newFile('hello');
    const { derive, reads } = counter();

    const secondStore = await store(path, derive);

    expect(secondStore).toMatchObject({
      length: 5,
      sizeBytes: 5,
    });

    const thirdStore = await store(path, derive);
    expect(thirdStore).toMatchObject({ length: 5 });
    const secondReads = reads();
    expect(secondReads).toBe(1);
  });

  test('reads it again once its content changed', async () => {
    const store = fileFactsStore<Measured>(8);
    const path = await newFile('hello');
    const { derive, reads } = counter();

    await store(path, derive);
    await writeFile(path, 'hello again', 'utf8');

    const secondStore = await store(path, derive);
    expect(secondStore).toMatchObject({ length: 11 });
    const secondReads = reads();
    expect(secondReads).toBe(2);
  });

  test('reads it again when it was touched at the same size', async () => {
    const store = fileFactsStore<Measured>(8);
    const path = await newFile('abcde');
    const { derive, reads } = counter();

    await store(path, derive);
    await utimes(path, new Date(), new Date(Date.now() + 60_000));
    await store(path, derive);

    const secondReads = reads();
    expect(secondReads).toBe(2);
  });

  test('reports nothing for a file that is not there', async () => {
    const store = fileFactsStore<Measured>(8);

    const missingSessionStore = await store('/missing/session.jsonl', (content) => {
      const value = { length: content.length };
      return value;
    });
    expect(missingSessionStore).toBeUndefined();
  });

  // A directory stats like a file and refuses to be read, which is the shape of
  // a session file replaced between the scan and the read.
  test('reports nothing when the read fails after the stat succeeded', async () => {
    const store = fileFactsStore<Measured>(8);
    const tempDir = tmpdir();
    const directory = await mkdtemp(join(tempDir, 'file-facts-dir-'));

    const secondStore = await store(directory, (content) => {
      const value = { length: content.length };
      return value;
    });
    expect(secondStore).toBeUndefined();
  });
});
