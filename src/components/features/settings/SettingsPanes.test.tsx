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
  test('opens on Appearance, which is what every visit is for today', async () => {
    mount();

    const entry = screen.getByRole('button', { name: 'Appearance' });

    expect(entry.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeDefined();

    // The rail stays for the panes to come, and choosing the open one is a no-op.
    await user.click(entry);

    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeDefined();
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
