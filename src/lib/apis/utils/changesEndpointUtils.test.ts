import {
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  expect,
  test,
  vi,
} from 'vitest';

import { encodeReference } from '@services/history/utils/cursorStoreUtils';

import { HEARTBEAT_MS } from '../constants';

import { handleChangeStream } from './changesEndpointUtils';

interface Session {
  readonly home: string;
  readonly filePath: string;
}

interface Stream {
  readonly next: () => Promise<string>;
  readonly cancel: () => Promise<void>;
}

const streamFor = async (filePath: string, home: string, controller: AbortController): Promise<Response> => {
  const request = new Request(
    `https://local/api/changes?file=${encodeURIComponent(filePath)}`,
    { signal: controller.signal },
  );
  return handleChangeStream(request, { home });
};

const reading = (response: Response): Stream => {
  const reader = response.body?.getReader();

  if (reader == null) {
    throw new Error('the change stream carried no body');
  }

  const decoder = new TextDecoder();

  const stream: Stream = {
    next: async () => {
      const outcome = (await reader.read());
      return decoder.decode(outcome.value);
    },
    cancel: async () => {
      await reader.cancel();
    },
  };
  return stream;
};

// A transcript somewhere the resolved roots will admit it.
const session = async (): Promise<Session> => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'changes-home-'));
  const directory = join(home, '.claude', 'projects', 'demo');

  await mkdir(directory, { recursive: true });

  const filePath = join(directory, 'session.jsonl');

  await writeFile(filePath, '{}\n', 'utf8');

  const secondSession: Session = {
    home,
    filePath,
  };
  return secondSession;
};

test('refuses a request that names no file', async () => {
  const controller = new AbortController();
  const response = await handleChangeStream(new Request('https://local/api/changes', {
    signal: controller.signal,
  }));

  expect(response.status).toBe(400);
});

test('refuses a file outside the agent roots rather than watching it', async () => {
  const { home } = await session();
  const controller = new AbortController();
  const tempDir = tmpdir();
  const outside = await mkdtemp(join(tempDir, 'changes-outside-'));
  const stray = join(outside, 'secret.jsonl');

  await writeFile(stray, 'x', 'utf8');

  const response = await streamFor(stray, home, controller);

  expect(response.status).toBe(400);
});

test('announces itself, then says so when the open conversation grows', async () => {
  const { home, filePath } = await session();
  const controller = new AbortController();
  const response = await streamFor(filePath, home, controller);

  const found = response.headers.get('content-type');
  expect(found).toBe('text/event-stream');

  const stream = reading(response);

  const next = await stream.next();
  expect(next).toContain('event: ready');

  await writeFile(filePath, '{}\n{"more":1}\n', 'utf8');

  const secondNext = await stream.next();
  expect(secondNext).toBe('event: changed\ndata: 1\n\n');

  await stream.cancel();
  controller.abort();
});

test('ends the stream when the request is aborted', async () => {
  const { home, filePath } = await session();
  const controller = new AbortController();
  const response = await streamFor(filePath, home, controller);
  const reader = response.body?.getReader();

  if (reader == null) {
    throw new Error('the change stream carried no body');
  }

  await reader.read();
  controller.abort();

  const outcome = (await reader.read());
  expect(outcome.done).toBe(true);
});

test('watches a session held in a database, and shrugs at the absent sidecar', async () => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'changes-db-'));
  const directory = join(home, '.claude', 'projects', 'demo');

  await mkdir(directory, { recursive: true });

  const databasePath = join(directory, 'state.vscdb');

  await writeFile(databasePath, 'not really sqlite', 'utf8');

  const controller = new AbortController();
  const response = await streamFor(encodeReference({
    databasePath,
    sessionId: 'chat',
  }), home, controller);
  const stream = reading(response);

  const next = await stream.next();
  expect(next).toContain('event: ready');

  await writeFile(databasePath, 'still not sqlite, but longer', 'utf8');

  const secondNext = await stream.next();
  expect(secondNext).toBe('event: changed\ndata: 1\n\n');

  await stream.cancel();
  controller.abort();
});

test('keeps the connection warm while nothing is happening', async () => {
  const { home, filePath } = await session();
  const controller = new AbortController();

  // Installed before the stream, or its interval is a real one already.
  vi.useFakeTimers({ shouldAdvanceTime: true });

  const response = await streamFor(filePath, home, controller);
  const stream = reading(response);

  await stream.next();

  vi.advanceTimersByTime(HEARTBEAT_MS);

  const next = await stream.next();
  expect(next).toBe(': ping\n\n');

  vi.useRealTimers();

  await stream.cancel();
  controller.abort();
});
