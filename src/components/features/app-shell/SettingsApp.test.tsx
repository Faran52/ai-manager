import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
} from 'vitest';

import { themeStorageKey } from '@config/storageKeys';

import { SettingsApp } from './SettingsApp';

const platform = (value: string): void => {
  Object.defineProperty(navigator, 'platform', {
    configurable: true,
    value,
  });
};

afterEach(() => {
  localStorage.clear();
  platform('');
});

test.each([
  ['MacIntel', 'true'],
  ['Win32', 'false'],
])('on %s, room for the window buttons is %s', (value, room) => {
  platform(value);
  render(<SettingsApp />);

  const rail = screen.getByRole('navigation', { name: 'Settings' });
  expect(rail.dataset.trafficLights).toBe(room);
});

test('fills its own window with the panes', () => {
  render(<SettingsApp />);

  const settingsWindow = document.querySelector('[data-settings-window]');
  expect(settingsWindow).not.toBeNull();
  const settingsRail = document.querySelector('[data-settings-rail]');
  expect(settingsRail).not.toBeNull();
  const appearanceHeading = screen.getByRole('heading', { name: 'Appearance' });
  expect(appearanceHeading).toBeDefined();
});

test('reads the preferences for itself, sharing no memory with the window that opened it', async () => {
  render(<SettingsApp />);

  await userEvent.click(screen.getByRole('radio', { name: 'Light' }));

  // What it writes is what the other window hears about.
  const stored = localStorage.getItem(themeStorageKey);
  expect(stored).toBe('light');
});
