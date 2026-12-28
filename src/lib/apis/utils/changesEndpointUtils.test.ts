import { EventEmitter } from 'node:events';
import { watch as watchFile } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  expect,
  test,
  vi,
} from 'vitest';

import { encodeReference } from '@services/history/utils/cursorStoreUtils';

import { CHANGE_DEBOUNCE_MS } from '../constants';

import { watchSession } from './changesEndpointUtils';

interface Session {
  readonly home: string;
  readonly filePath: string;
}

vi.mock('node:fs', { spy: true });

// Long enough for a change to have been reported, had one been going to be.
const QUIET_MS = CHANGE_DEBOUNCE_MS * 3;

// A transcript somewhere the resolved roots will admit it.
const newSession = async (name = 'session.jsonl'): Promise<Session> => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'changes-home-'));
  const directory = join(home, '.claude', 'projects', 'demo');
  const filePath = join(directory, name);

  await mkdir(directory, { recursive: true });
  await writeFile(filePath, '{}\n', 'utf8');

  const session: Session = {
    home,
    filePath,
  };
  return session;
};

test('says so once when the open conversation grows in a burst', async () => {
  const { home, filePath } = await newSession();
  const watch = new AbortController();
  const onChange = vi.fn();

  await watchSession(filePath, onChange, watch.signal, { home });
  await writeFile(filePath, '{}\n{"more":1}\n', 'utf8');
  await writeFile(filePath, '{}\n{"more":1}\n{"more":2}\n', 'utf8');

  await vi.waitFor(() => {
    expect(onChange).toHaveBeenCalled();
  }, 5000);

  watch.abort();
});

test('never watches a file outside the agent roots', async () => {
  const { home } = await newSession();
  const tempDir = tmpdir();
  const outside = await mkdtemp(join(tempDir, 'changes-outside-'));
  const stray = join(outside, 'secret.jsonl');
  const watch = new AbortController();
  const onChange = vi.fn();

  await writeFile(stray, 'x', 'utf8');
  await watchSession(stray, onChange, watch.signal, { home });
  await writeFile(stray, 'xy', 'utf8');
  await sleep(QUIET_MS);

  expect(onChange).not.toHaveBeenCalled();

  watch.abort();
});

test('stays quiet once the conversation is closed', async () => {
  const { home, filePath } = await newSession();
  const watch = new AbortController();
  const onChange = vi.fn();

  await watchSession(filePath, onChange, watch.signal, { home });
  await writeFile(filePath, '{}\n{"more":1}\n', 'utf8');
  watch.abort();
  await sleep(QUIET_MS);

  expect(onChange).not.toHaveBeenCalled();
});

test('never starts for a conversation closed before it could', async () => {
  const { home, filePath } = await newSession();
  const watch = new AbortController();
  const onChange = vi.fn();

  watch.abort();
  await watchSession(filePath, onChange, watch.signal, { home });
  await writeFile(filePath, '{}\n{"more":1}\n', 'utf8');
  await sleep(QUIET_MS);

  expect(onChange).not.toHaveBeenCalled();
});

test('watches a session held in a database, and shrugs at the absent sidecar', async () => {
  const { home, filePath: databasePath } = await newSession('state.vscdb');
  const watch = new AbortController();
  const onChange = vi.fn();
  const reference = encodeReference({
    databasePath,
    sessionId: 'chat',
  });

  await watchSession(reference, onChange, watch.signal, { home });
  await writeFile(databasePath, 'not really sqlite', 'utf8');

  await vi.waitFor(() => {
    expect(onChange).toHaveBeenCalled();
  }, 5000);

  watch.abort();
});

test('takes a watcher that fails for a change, rather than ending the process', async () => {
  const { home, filePath } = await newSession();
  const watch = new AbortController();
  const onChange = vi.fn();

  vi.mocked(watchFile).mockClear();
  await watchSession(filePath, onChange, watch.signal, { home });

  const watchers = vi.mocked(watchFile)
    .mock.results
    .map(({ value }) => {
      return value instanceof EventEmitter ? value : undefined;
    });
  const cause = new Error('EPERM');
  watchers[0]?.emit('error', cause);

  await vi.waitFor(() => {
    expect(onChange).toHaveBeenCalledTimes(1);
  }, 5000);

  watch.abort();
});
