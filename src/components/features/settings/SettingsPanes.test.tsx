import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { SettingsPanes } from './SettingsPanes';

const user = userEvent.setup({ pointerEventsCheck: 0 });

const mount = (): ReturnType<typeof render> => {
  return render(
    <SettingsPanes
      themeMode="dark"
      onThemeChange={vi.fn()}
    />,
  );
};

describe('SettingsPanes', () => {
  test('opens on Appearance and turns to disk space, read only once asked for', async () => {
    const fetched = vi.fn(() => {
      return Promise.resolve(Response.json({
        agents: [{
          agent: 'claude',
          label: 'Claude Code',
          bytes: 2_048,
          entries: [],
          reclaimableBytes: 0,
        }],
        totalBytes: 2_048,
        reclaimableBytes: 0,
        partial: false,
      }));
    });

    vi.stubGlobal('fetch', fetched);
    mount();

    const appearance = screen.getByRole('button', { name: 'Appearance' });

    expect(appearance.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeDefined();
    expect(fetched).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Disk space' }));

    expect(appearance.getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Disk space' })).toBeDefined();
    expect(await screen.findByText('2KB held by 1 agent')).toBeDefined();
    vi.unstubAllGlobals();
  });

  test('holds the look of the app rather than the header', () => {
    mount();

    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveProperty('checked', true);
    expect(screen.getByRole('radio', { name: 'Normal' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cobalt' })).toBeDefined();
    expect(screen.getByRole('combobox')).toBeDefined();
  });

  test('leaves the build and its updates to the about window that carries them', () => {
    mount();

    expect(screen.queryByText('Version')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'About' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'On launch' })).toBeNull();
  });
});
