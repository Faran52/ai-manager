import {
  act,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  describe,
  expect,
  test,
} from 'vitest';

import { stubUpdater } from '@mocks/updaterFixtures';

import { UpdateBanner } from './UpdateBanner';

afterEach(() => {
  Reflect.deleteProperty(window, 'bindings');
  localStorage.clear();
});

describe('UpdateBanner', () => {
  test('announces an available release and can be dismissed', async () => {
    stubUpdater(() => {
      return Promise.resolve({
        available: true,
        version: '2.1.0',
      });
    });

    render(<UpdateBanner />);

    await screen.findByText('Version 2.1.0 is available');

    await userEvent.click(screen.getByRole('button', { name: 'Later' }));

    const versionIsAvailableText = screen.queryByText('Version 2.1.0 is available');
    expect(versionIsAvailableText).toBeNull();
  });

  test('stays hidden when there is nothing to install', async () => {
    stubUpdater(() => {
      return Promise.resolve({ available: false });
    });

    render(<UpdateBanner />);

    await waitFor(() => {
      const updateBanner = document.querySelector('[data-update-banner]');
      expect(updateBanner).toBeNull();
    });
  });

  test('stays hidden when the check fails', async () => {
    stubUpdater(() => {
      const error = new Error('offline');
      return Promise.reject(error);
    });

    render(<UpdateBanner />);

    await waitFor(() => {
      const updateBanner = document.querySelector('[data-update-banner]');
      expect(updateBanner).toBeNull();
    });
  });

  test('asks nothing in a browser, which has no build of its own to replace', async () => {
    Reflect.deleteProperty(window, 'bindings');

    render(<UpdateBanner />);

    await waitFor(() => {
      const updateBanner = document.querySelector('[data-update-banner]');
      expect(updateBanner).toBeNull();
    });
  });

  test('offers the install where the shell can swap its own bundle, and says so while it runs', async () => {
    let settle = (): void => {
      return undefined;
    };

    stubUpdater(() => {
      return Promise.resolve({
        available: true,
        version: '9.9.9',
      });
    }, () => {
      return new Promise<void>((resolve) => {
        settle = resolve;
      });
    });

    render(<UpdateBanner />);

    const install = await screen.findByRole('button', { name: 'Install and restart' });

    await userEvent.click(install);

    await waitFor(() => {
      const downloadingUpdateText = screen.getByText('Downloading update…');
      expect(downloadingUpdateText).not.toBeNull();
    });

    // The row holds the download rather than offering the buttons again.
    const laterButton = screen.queryByRole('button', { name: 'Later' });
    expect(laterButton).toBeNull();
    // Nothing to show until the shell reports a figure.
    const progressbar = screen.queryByRole('progressbar');
    expect(progressbar).toBeNull();

    act(() => {
      window.dispatchEvent(new CustomEvent('app-update-progress', { detail: 0.42 }));
    });

    const bar = await screen.findByRole('progressbar');

    const attribute = bar.getAttribute('aria-valuenow');
    expect(attribute).toBe('42');
    const secondDownloadingUpdateText = screen.getByText('Downloading update… 42%');
    expect(secondDownloadingUpdateText).not.toBeNull();

    settle();
  });

  test('offers no install button where the shell has no way to swap the bundle', async () => {
    stubUpdater(() => {
      return Promise.resolve({
        available: true,
        version: '9.9.9',
      });
    });

    render(<UpdateBanner />);

    await screen.findByRole('button', { name: 'Later' });
    const installAndRestartButton = screen.queryByRole('button', { name: 'Install and restart' });
    expect(installAndRestartButton).toBeNull();
  });
});
