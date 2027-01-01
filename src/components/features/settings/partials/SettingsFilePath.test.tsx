import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { SettingsFilePath } from './SettingsFilePath';

import type { ScopeSettings } from '@services/settings/settingsService';

const scope = (overrides: Partial<ScopeSettings>): ScopeSettings => {
  const scopeSettings: ScopeSettings = {
    scope: 'user',
    path: '/home/me/.claude/settings.json',
    exists: true,
    readable: true,
    editable: true,
    permissions: {
      allow: [],
      deny: [],
      ask: [],
      additionalDirectories: [],
    },
    env: [],
    preservedKeys: [],
    ...overrides,
  };
  return scopeSettings;
};

test('prints the path with a break after each slash and says when the file is missing', () => {
  const { container, rerender } = render(<SettingsFilePath scope={scope({})} />);

  const wbrs = container.querySelectorAll('wbr');
  expect(wbrs).toHaveLength(4);
  const willBeCreatedText = screen.queryByText(/will be created on save/u);
  expect(willBeCreatedText).toBeNull();

  rerender(<SettingsFilePath scope={scope({ exists: false })} />);
  const secondWillBeCreatedText = screen.getByText(/will be created on save/u);
  expect(secondWillBeCreatedText).toBeDefined();

  rerender(
    <SettingsFilePath scope={scope({
      exists: false,
      editable: false,
    })}
    />,
  );

  const notOnDiskText = screen.getByText(/not on disk/u);
  expect(notOnDiskText).toBeDefined();
});

test('the path reads left to right on any page', () => {
  const { container } = render(<SettingsFilePath scope={scope({})} />);

  const path = container.querySelector('[dir="ltr"]');
  expect(path?.textContent).toBe('/home/me/.claude/settings.json');
});
