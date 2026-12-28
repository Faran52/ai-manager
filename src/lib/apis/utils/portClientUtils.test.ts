import {
  expect,
  test,
  vi,
} from 'vitest';

import { createPortClient } from './portClientUtils';

import type { ClientMessage } from '../messages';

test('hands each answer to the call that asked, whatever order they land in', async () => {
  const sent: ClientMessage[] = [];
  const client = createPortClient({
    postMessage: (message) => {
      sent.push(message);
    },
  });

  const first = client.request('projects', {});
  const second = client.request('stats', { projectId: 'p' });

  expect(sent).toEqual([
    {
      type: 'request',
      id: 1,
      name: 'projects',
      body: {},
    },
    {
      type: 'request',
      id: 2,
      name: 'stats',
      body: { projectId: 'p' },
    },
  ]);

  client.receive({
    type: 'result',
    id: 2,
    payload: { stats: null },
  });

  client.receive({
    type: 'result',
    id: 1,
    payload: { projects: [] },
  });

  await expect(first).resolves.toEqual({ projects: [] });
  await expect(second).resolves.toEqual({ stats: null });
});

test('fails a call with the reason the worker gave, and ignores an answer nobody awaits', async () => {
  const client = createPortClient({ postMessage: vi.fn() });
  const request = client.request('messages', {});

  client.receive({
    type: 'failure',
    id: 1,
    message: 'gone',
  });

  client.receive({
    type: 'failure',
    id: 9,
    message: 'nobody asked',
  });

  client.receive({
    type: 'result',
    id: 9,
    payload: {},
  });

  await expect(request).rejects.toThrow('gone');
});

test('reports changes to the open conversation until it is closed', () => {
  const postMessage = vi.fn();
  const onChange = vi.fn();
  const client = createPortClient({ postMessage });
  const stop = client.watchSession('/history/a b.jsonl', onChange);

  expect(postMessage).toHaveBeenLastCalledWith({
    type: 'watch',
    id: 1,
    filePath: '/history/a b.jsonl',
  });

  client.receive({
    type: 'changed',
    id: 1,
  });

  stop();

  client.receive({
    type: 'changed',
    id: 1,
  });

  expect(onChange).toHaveBeenCalledTimes(1);

  expect(postMessage).toHaveBeenLastCalledWith({
    type: 'unwatch',
    id: 1,
  });
});
