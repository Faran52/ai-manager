import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { stubRequests } from '@mocks/desktopBindings';

import { SettingsPanes } from './SettingsPanes';

const user = userEvent.setup({ pointerEventsCheck: 0 });

const mount = (trafficLights = false): ReturnType<typeof render> => {
  return render(
    <SettingsPanes
      themeMode="dark"
      onThemeChange={vi.fn()}
      trafficLights={trafficLights}
    />,
  );
};

describe('SettingsPanes', () => {
  test('opens on Appearance and turns to disk space, read only once asked for', async () => {
    const fetched = vi.fn(() => {
      const body = {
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
      };
      return Promise.resolve(body);
    });

    stubRequests(fetched);
    mount();

    const appearance = screen.getByRole('button', { name: 'Appearance' });

    const attribute = appearance.getAttribute('aria-current');
    expect(attribute).toBe('page');
    const appearanceHeading = screen.getByRole('heading', { name: 'Appearance' });
    expect(appearanceHeading).toBeDefined();
    expect(fetched).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Disk space' }));

    const ariaCurrentAttribute = appearance.getAttribute('aria-current');
    expect(ariaCurrentAttribute).toBeNull();
    const diskSpaceHeading = screen.getByRole('heading', { name: 'Disk space' });
    expect(diskSpaceHeading).toBeDefined();
    const kbHeldByText = await screen.findByText('2KB held by 1 agent');
    expect(kbHeldByText).toBeDefined();
    vi.unstubAllGlobals();
  });

  test('holds the look of the app rather than the header', () => {
    mount();

    const darkRadio = screen.getByRole('radio', { name: 'Dark' });
    expect(darkRadio).toHaveProperty('checked', true);
    const normalRadio = screen.getByRole('radio', { name: 'Normal' });
    expect(normalRadio).toBeDefined();
    const cobaltButton = screen.getByRole('button', { name: 'Cobalt' });
    expect(cobaltButton).toBeDefined();
    const combobox = screen.getByRole('combobox');
    expect(combobox).toBeDefined();
  });

  test('keeps room for the window buttons only where macOS draws them', () => {
    mount(true);
    mount(false);

    const marks = screen
      .getAllByRole('navigation', { name: 'Settings' })
      .map((rail) => {
        return rail.dataset.trafficLights;
      });
    expect(marks).toEqual(['true', 'false']);
  });

  test('leaves the build and its updates to the about window that carries them', () => {
    mount();

    const versionText = screen.queryByText('Version');
    expect(versionText).toBeNull();
    const aboutHeading = screen.queryByRole('heading', { name: 'About' });
    expect(aboutHeading).toBeNull();
    const onLaunchRadio = screen.queryByRole('radio', { name: 'On launch' });
    expect(onLaunchRadio).toBeNull();
  });
});
