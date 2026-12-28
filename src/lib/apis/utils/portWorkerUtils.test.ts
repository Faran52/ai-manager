import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  expect,
  test,
  vi,
} from 'vitest';

import { failWith } from '@mocks/desktopBindings';
import { newDirWithSession, stubAgentEnv } from '@mocks/endpointRequestFixtures';

import { createPortWorker } from './portWorkerUtils';

stubAgentEnv();

test('answers a request with its payload', async () => {
  const claudeDir = await newDirWithSession();
  const postMessage = vi.fn();
  const worker = createPortWorker({ postMessage }, { claudeDir });

  await worker.receive({
    type: 'request',
    id: 7,
    name: 'sessions',
    body: {
      agent: 'claude',
      projectId: 'proj',
    },
  });

  expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({
    type: 'result',
    id: 7,
  }));
});

test('passes on a refusal, and keeps the detail of anything else to itself', async () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(vi.fn());
  const postMessage = vi.fn();
  const pluginAction = vi.fn(() => {
    return failWith('/private/path exploded');
  });
  const worker = createPortWorker({ postMessage }, { pluginAction });

  await worker.receive({
    type: 'request',
    id: 1,
    name: 'stats',
    body: {},
  });

  await worker.receive({
    type: 'request',
    id: 2,
    name: 'plugin-action',
    body: {
      action: 'enable',
      plugin: 'a@b',
      scope: 'user',
      projectPath: '/repo',
    },
  });

  expect(postMessage.mock.calls).toEqual([
    [{
      type: 'failure',
      id: 1,
      message: 'A non-empty projectId is required.',
    }],
    [{
      type: 'failure',
      id: 2,
      message: 'Unexpected error.',
    }],
  ]);

  expect(consoleError).toHaveBeenCalledTimes(1);

  consoleError.mockRestore();
});

test('watches for a window until told to stop, or until the window goes', async () => {
  const claudeDir = await newDirWithSession();
  const filePath = join(claudeDir, 'projects', 'proj', 's.jsonl');
  const postMessage = vi.fn();
  const worker = createPortWorker({ postMessage }, { claudeDir });

  await worker.receive({
    type: 'watch',
    id: 3,
    filePath,
  });

  await appendFile(filePath, '\n{}\n', 'utf8');

  await vi.waitFor(() => {
    expect(postMessage).toHaveBeenCalledWith({
      type: 'changed',
      id: 3,
    });
  }, 5000);

  await worker.receive({
    type: 'unwatch',
    id: 3,
  });

  await worker.receive({
    type: 'watch',
    id: 4,
    filePath,
  });

  worker.close();
  postMessage.mockClear();
  await appendFile(filePath, '{}\n', 'utf8');

  await new Promise((resolve) => {
    setTimeout(resolve, 900);
  });

  expect(postMessage).not.toHaveBeenCalled();
});
