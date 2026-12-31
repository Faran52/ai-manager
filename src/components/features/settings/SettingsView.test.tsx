import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { failWith, stubRequests } from '@mocks/desktopBindings';

import { SettingsView } from './SettingsView';

import type { ScopeSettings, SettingsScope } from '@services/settings/settingsService';
import type { ComponentProps } from 'react';
import type { AsyncResource } from '../history-data';

afterEach(() => {
  vi.unstubAllGlobals();
});

const noop = (): void => {
  return undefined;
};

const scope = (name: SettingsScope, overrides: Partial<ScopeSettings> = {}): ScopeSettings => {
  const scopeSettings: ScopeSettings = {
    scope: name,
    path: `/home/.claude/${name}.json`,
    exists: true,
    readable: true,
    permissions: {
      allow: ['Bash(ls:*)'],
      deny: [],
      ask: [],
      additionalDirectories: [],
    },
    env: [],
    preservedKeys: [],
    format: 'json',
    editable: true,
    ...overrides,
  };
  return scopeSettings;
};

const resource = (
  status: AsyncResource<readonly ScopeSettings[]>['status'],
  data: readonly ScopeSettings[] | undefined,
  reload = noop,
): AsyncResource<readonly ScopeSettings[]> => {
  const asyncResource: AsyncResource<readonly ScopeSettings[]> = {
    status,
    data,
    reload,
  };
  return asyncResource;
};

test('shows the active scope with its path and rules', () => {
  render(
    <SettingsView
      settings={resource('ready', [
        scope('user'),
        scope('project'),
        scope('local'),
      ])}
      agent="claude"
      projectPath="/repo"
    />,
  );

  const homeClaudeUserText = screen.getByText('/home/.claude/user.json');
  expect(homeClaudeUserText).toBeDefined();
  const bashLsText = screen.getByText('Bash(ls:*)');
  expect(bashLsText).toBeDefined();
  const allowedText = screen.getByText('Allowed');
  expect(allowedText).toBeDefined();
  const environmentVariablesText = screen.getByText('Environment variables');
  expect(environmentVariablesText).toBeDefined();
});

test('switches to another scope and shows its own file', async () => {
  render(
    <SettingsView
      agent="claude"
      settings={resource('ready', [
        scope('user'),
        scope('project', {
          permissions: {
            allow: [],
            deny: ['Read(./.env)'],
            ask: [],
            additionalDirectories: [],
          },
        }),
      ])}
      projectPath="/repo"
    />,
  );

  await userEvent.click(screen.getByText('Project'));

  const homeClaudeProjectText = screen.getByText('/home/.claude/project.json');
  expect(homeClaudeProjectText).toBeDefined();
  const readEnvText = screen.getByText('Read(./.env)');
  expect(readEnvText).toBeDefined();
  const bashLsText = screen.queryByText('Bash(ls:*)');
  expect(bashLsText).toBeNull();
});

test('parks an unsaved edit when the scope changes rather than discarding it', async () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('user'), scope('project')])}
      projectPath="/repo"
      agent="claude"
    />,
  );

  await userEvent.click(screen.getByTitle('Add a rule to Denied'));
  await userEvent.type(screen.getByLabelText('Add a rule to Denied'), 'Read(./.env){Enter}');
  const unsavedChangesText = screen.getByText('Unsaved changes');
  expect(unsavedChangesText).toBeDefined();
  expect(screen.getByText('User').closest('button')?.textContent).toContain('2');

  await userEvent.click(screen.getByText('Project'));
  const readEnvText = screen.queryByText('Read(./.env)');
  expect(readEnvText).toBeNull();
  const secondUnsavedChangesText = screen.queryByText('Unsaved changes');
  expect(secondUnsavedChangesText).toBeNull();

  await userEvent.click(screen.getByText('User'));
  const secondReadEnvText = screen.getByText('Read(./.env)');
  expect(secondReadEnvText).toBeDefined();
  const thirdUnsavedChangesText = screen.getByText('Unsaved changes');
  expect(thirdUnsavedChangesText).toBeDefined();
});

test('nudges towards a project when only the user scope is available', () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('user')])}
      projectPath={null}
      agent="claude"
    />,
  );

  const pickAProjectText = screen.getByText(/Pick a project in the sidebar/);
  expect(pickAProjectText).toBeDefined();
});

test('names a file that does not exist yet and the keys it will keep', async () => {
  render(
    <SettingsView
      agent="claude"
      settings={resource('ready', [scope('user', {
        exists: false,
        preservedKeys: [{
          name: 'hooks',
          value: 'PreToolUse',
        }, { name: 'statusLine' }],
      })])}
      projectPath="/repo"
    />,
  );

  const willBeCreatedText = screen.getByText(/will be created on save/);
  expect(willBeCreatedText).toBeDefined();
  const folded = screen.queryByText('hooks');
  expect(folded).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: /^2 /u }));

  const hooksText = await screen.findByText('hooks');
  expect(hooksText).toBeDefined();
  const statusLineText = screen.getByText('statusLine');
  expect(statusLineText).toBeDefined();
});

test('refuses to save over a file it could not parse', () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('user', { readable: false })])}
      agent="claude"
      projectPath="/repo"
    />,
  );

  const notValidJsonText = screen.getByText(/not valid JSON/);
  expect(notValidJsonText).toBeDefined();
  const saveText = screen.queryByText('Save settings');
  expect(saveText).toBeNull();
});

test('waits while loading and reports a read failure', () => {
  const { rerender } = render(
    <SettingsView
      settings={resource('loading', undefined)}
      projectPath="/repo"
      agent="claude"
    />,
  );

  const saveSettingsText = screen.queryByText('Save settings');
  expect(saveSettingsText).toBeNull();

  const settings: ComponentProps<typeof SettingsView>['settings'] = {
    status: 'error',
    error: 'denied',
    reload: noop,
  };

  rerender(
    <SettingsView
      settings={settings}
      projectPath="/repo"
      agent="claude"
    />,
  );

  const deniedText = screen.getByText('denied');
  expect(deniedText).toBeDefined();
});

test('says so when the chosen scope is not among the loaded ones', () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('project')])}
      projectPath="/repo"
      agent="claude"
    />,
  );

  const noSettingsFileText = screen.getByText('No settings file for this scope');
  expect(noSettingsFileText).toBeDefined();
});

test('saves an edited rule list and reloads', async () => {
  const reload = vi.fn();

  stubRequests(vi.fn(() => {
    const answer = { scope: scope('user') };
    return answer;
  }));

  render(
    <SettingsView
      settings={resource('ready', [scope('user')], reload)}
      projectPath="/repo"
      agent="claude"
    />,
  );

  await userEvent.click(screen.getByTitle('Add a rule to Denied'));
  await userEvent.type(screen.getByLabelText('Add a rule to Denied'), 'Read(./.env){Enter}');
  await userEvent.click(screen.getByText('Save settings'));

  await waitFor(() => {
    expect(reload).toHaveBeenCalledTimes(1);
  });

  const savedText = await screen.findByText('Saved');
  expect(savedText).toBeDefined();
});

test('reports a failed save', async () => {
  stubRequests(vi.fn(() => {
    return failWith('read-only file system');
  }));

  render(
    <SettingsView
      settings={resource('ready', [scope('user')])}
      projectPath={null}
      agent="claude"
    />,
  );

  await userEvent.click(screen.getByText('Save settings'));

  const readOnlyFileText = await screen.findByText('read-only file system');
  expect(readOnlyFileText).toBeDefined();
});

test('edits directories and environment variables before saving', async () => {
  stubRequests(vi.fn(() => {
    const answer = { scope: scope('user') };
    return answer;
  }));

  render(
    <SettingsView
      settings={resource('ready', [scope('user')])}
      projectPath="/repo"
      agent="claude"
    />,
  );

  await userEvent.click(screen.getByTitle('Add a rule to Additional directories'));

  await userEvent.type(
    screen.getByLabelText('Add a rule to Additional directories'),
    '../shared{Enter}',
  );

  const sharedText = screen.getByText('../shared');
  expect(sharedText).toBeDefined();

  await userEvent.click(screen.getByTitle('Add an environment variable'));
  await userEvent.type(screen.getByLabelText('Variable name'), 'A');
  await userEvent.type(screen.getByLabelText('Value'), 'b{Enter}');

  const aText = screen.getByText('A');
  expect(aText).toBeDefined();
});

test('reads a surface it may not write instead of offering the editors', () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('user', {
        path: '/home/.codex/config.toml',
        format: 'toml',
        editable: false,
        preservedKeys: [{ name: 'model' }, { name: 'mcp_servers.webstorm' }],
      })])}
      projectPath="/repo"
      agent="codex"
    />,
  );

  const homeCodexConfigText = screen.getByText('/home/.codex/config.toml');
  expect(homeCodexConfigText).toBeDefined();
  const readOnlyHereText = screen.getByText('Read-only here');
  expect(readOnlyHereText).toBeDefined();
  const modelText = screen.getByText('model');
  expect(modelText).toBeDefined();
  const mcpServersWebstormText = screen.getByText('mcp_servers.webstorm');
  expect(mcpServersWebstormText).toBeDefined();
  const allowedText = screen.queryByText('Allowed');
  expect(allowedText).toBeNull();
  const environmentVariablesText = screen.queryByText('Environment variables');
  expect(environmentVariablesText).toBeNull();
  const saveSettingsText = screen.queryByText('Save settings');
  expect(saveSettingsText).toBeNull();
});

test('says a read-only file that exists holds nothing yet', () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('user', {
        format: 'toml',
        editable: false,
      })])}
      projectPath="/repo"
      agent="codex"
    />,
  );

  const noSettingsInText = screen.getByText(/no settings in it yet/u);
  expect(noSettingsInText).toBeDefined();
  const notOnDiskText = screen.queryByText('not on disk');
  expect(notOnDiskText).toBeNull();
});

test('never promises to create a file it has no way to write', () => {
  render(
    <SettingsView
      settings={resource('ready', [scope('user', {
        exists: false,
        format: 'toml',
        editable: false,
      })])}
      projectPath="/repo"
      agent="codex"
    />,
  );

  const notOnDiskText = screen.getByText('not on disk');
  expect(notOnDiskText).toBeDefined();
  const willBeCreatedText = screen.queryByText(/will be created on save/u);
  expect(willBeCreatedText).toBeNull();
  const saveSettingsText = screen.queryByText('Save settings');
  expect(saveSettingsText).toBeNull();
  const doesNotExistText = screen.getByText(/does not exist yet/u);
  expect(doesNotExistText).toBeDefined();
});

test('says an agent has no settings file of its own', () => {
  render(
    <SettingsView
      settings={resource('ready', [])}
      projectPath="/repo"
      agent="copilot"
    />,
  );

  const noSettingsFileText = screen.getByText(/no settings file of its own/u);
  expect(noSettingsFileText).toBeDefined();
});
