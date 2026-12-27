import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { parseJsonContainer } from '@utils/jsonUtils';

import { StoragePanel } from './StoragePanel';

import type { StorageReport } from '@services/storage/storageService';
import type { ComponentProps } from 'react';
import type { AsyncResource } from '../../history-data';

const noop = (): void => {
  return undefined;
};

const resource = (
  status: AsyncResource<StorageReport>['status'],
  data: StorageReport | undefined,
  error?: string,
): AsyncResource<StorageReport> => {
  const asyncResource: AsyncResource<StorageReport> = {
    status,
    data,
    error,
    reload: noop,
  };
  return asyncResource;
};

const report: StorageReport = {
  agents: [{
    agent: 'codex',
    label: 'Codex CLI',
    bytes: 4_000_000,
    reclaimableBytes: 3_500_000,
    entries: [
      {
        name: 'cache',
        path: '/home/.codex/cache',
        bytes: 3_500_000,
        reclaimable: true,
      },
      {
        name: 'plugins',
        path: '/home/.codex/plugins',
        bytes: 500_000,
        reclaimable: false,
      },
    ],
  }],
  totalBytes: 4_000_000,
  reclaimableBytes: 3_500_000,
  partial: false,
};

test('sums what the agents hold and what of it can go', () => {
  render(<StoragePanel storage={resource('ready', report)} />);

  const mbHeldByText = screen.getByText('4MB held by 1 agent');
  expect(mbHeldByText).toBeDefined();
  const mbIsCachesText = screen.getByText('3MB is caches, logs and temporary files');
  expect(mbIsCachesText).toBeDefined();
});

test('says the total is a floor when the scan was cut short', () => {
  render(
    <StoragePanel storage={resource('ready', {
      ...report,
      partial: true,
    })}
    />,
  );

  const stoppedAtItsText = screen.getByText(/stopped at its limit/);
  expect(stoppedAtItsText).toBeDefined();
});

test('says so when no agent holds anything', () => {
  render(
    <StoragePanel storage={resource('ready', {
      agents: [],
      totalBytes: 0,
      reclaimableBytes: 0,
      partial: false,
    })}
    />,
  );

  const noAgentStorageText = screen.getByText('No agent storage found');
  expect(noAgentStorageText).toBeDefined();
});

test('waits while measuring and reports a failure', () => {
  const { unmount } = render(<StoragePanel storage={resource('loading', undefined)} />);

  const storageLoading = document.querySelector('[data-storage-loading]');
  expect(storageLoading).not.toBeNull();
  unmount();

  render(<StoragePanel storage={resource('error', undefined, 'denied')} />);
  const deniedText = screen.getByText('denied');
  expect(deniedText).toBeDefined();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('offers to free only what the agents can rebuild, once confirmed', async () => {
  let asked: string | undefined;
  const reloads: number[] = [];

  vi.stubGlobal('fetch', vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
    asked = typeof init?.body === 'string' ? init.body : undefined;

    const body = Response.json({
      result: {
        removed: ['/home/.codex/cache'],
        freedBytes: 3_500_000,
        refused: [],
      },
    });
    return Promise.resolve(body);
  }));

  const storage: ComponentProps<typeof StoragePanel>['storage'] = {
    status: 'ready',
    data: report,
    reload: () => {
      reloads.push(1);
    },
  };

  render(
    <StoragePanel storage={storage} />,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Free up 3MB' }));

  const homeCodexCacheText = screen.getByText('/home/.codex/cache');
  expect(homeCodexCacheText).toBeDefined();
  const homeCodexPluginsText = screen.queryByText('/home/.codex/plugins');
  expect(homeCodexPluginsText).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Delete them' }));

  const jsonContainer = parseJsonContainer(asked ?? '{}');
  expect(jsonContainer).toEqual({ paths: ['/home/.codex/cache'] });
  const removedItemFreeingText = await screen.findByText('Removed 1 item, freeing 3MB.');
  expect(removedItemFreeingText).toBeDefined();
  expect(reloads).toHaveLength(1);
});

test('deletes nothing when the offer is dismissed', async () => {
  const fetchMock = vi.fn();

  vi.stubGlobal('fetch', fetchMock);
  render(<StoragePanel storage={resource('ready', report)} />);

  await userEvent.click(screen.getByRole('button', { name: 'Free up 3MB' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(fetchMock).not.toHaveBeenCalled();
  const reclaimNotice = document.querySelector('[data-reclaim-notice]');
  expect(reclaimNotice).toBeNull();
});

test('says nothing was deleted when the removal failed', async () => {
  vi.stubGlobal('fetch', vi.fn(() => {
    const error = new Error('denied');
    return Promise.reject(error);
  }));

  render(<StoragePanel storage={resource('ready', report)} />);

  await userEvent.click(screen.getByRole('button', { name: 'Free up 3MB' }));
  await userEvent.click(screen.getByRole('button', { name: 'Delete them' }));

  const nothingWasDeletedText = await screen.findByText('Nothing was deleted: the files could not be removed.');

  expect(nothingWasDeletedText)
    .toBeDefined();
});

test('offers nothing to free when everything held is worth keeping', () => {
  render(
    <StoragePanel storage={resource('ready', {
      ...report,
      reclaimableBytes: 0,
      agents: [{
        ...report.agents[0] ?? {
          agent: 'codex',
          label: 'Codex CLI',
          bytes: 0,
          reclaimableBytes: 0,
          entries: [],
        },
        reclaimableBytes: 0,
        entries: (report.agents[0]?.entries ?? [])
          .filter((entry) => {
            return !entry.reclaimable;
          }),
      }],
    })}
    />,
  );

  const freeUpMbButton = screen.queryByRole('button', { name: 'Free up 3MB' });
  expect(freeUpMbButton).toBeNull();
});
