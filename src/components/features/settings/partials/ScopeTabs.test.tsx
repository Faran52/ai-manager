import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { ScopeTabs } from './ScopeTabs';

import type { ScopeSettings } from '@services/settings/settingsService';

const scope = (overrides: Partial<ScopeSettings>): ScopeSettings => {
  const scopeSettings: ScopeSettings = {
    scope: 'user',
    path: '/home/settings.json',
    exists: true,
    readable: true,
    editable: true,
    permissions: {
      allow: ['Bash(git status:*)'],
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

test('counts what each file holds, marks a parked edit and switches on a click', async () => {
  const onSelect = vi.fn();
  const scopes = [
    scope({}),
    scope({
      scope: 'project',
      path: '/repo/.claude/settings.json',
      exists: false,
    }),
    scope({
      scope: 'local',
      path: '/repo/.claude/settings.local.json',
      editable: false,
      preservedKeys: [{ name: 'hooks' }],
    }),
  ];

  const drafts = {
    '/home/settings.json': {
      permissions: {
        allow: ['a', 'b'],
        deny: [],
        ask: [],
        additionalDirectories: [],
      },
      env: [],
    },
  };

  render(
    <ScopeTabs
      scopes={scopes}
      active="user"
      drafts={drafts}
      onSelect={onSelect}
    />,
  );

  const user = screen.getByRole('button', { name: /User/u });

  const attribute = user.getAttribute('aria-current');
  expect(attribute).toBe('true');
  expect(user.textContent).toContain('2');
  const titleUnsavedChanges = user.querySelector('[title="Unsaved changes"]');
  expect(titleUnsavedChanges).not.toBeNull();
  const project = screen.getByRole('button', { name: /Project/u });
  const projectCurrent = project.getAttribute('aria-current');
  expect(projectCurrent).toBeNull();
  const projectUnsaved = project.querySelector('[title="Unsaved changes"]');
  expect(projectUnsaved).toBeNull();
  expect(project.textContent).toContain('—');
  expect(screen.getByRole('button', { name: /Local/u }).textContent).not.toContain('0');

  await userEvent.click(screen.getByRole('button', { name: /Project/u }));
  expect(onSelect).toHaveBeenCalledWith('project');
});

test('offers no tabs until a file is known', () => {
  render(
    <ScopeTabs
      scopes={[]}
      active="user"
      drafts={{}}
      onSelect={vi.fn()}
    />,
  );

  const tabs = screen.queryByRole('navigation');
  expect(tabs).toBeNull();
});
