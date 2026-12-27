import {
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { projectScopedSettingsAgents, settingsAgents } from '@config/agents';

import {
  hasAgentSettings,
  isSettingsScope,
  projectScopedAgents,
  readAgentSettings,
  type ScopeSettings,
  type SettingsPatch,
  settingsSurfacesFor,
  surfacedAgents,
  writeScopeSettings,
} from './settingsService';

interface Workspace {
  readonly home: string;
  readonly project: string;
}

const EMPTY_PATCH: SettingsPatch = {
  permissions: {
    allow: [],
    deny: [],
    ask: [],
    additionalDirectories: [],
  },
  env: [],
};

const claudeUser = async (project: string, home: string): Promise<ScopeSettings> => {
  const [scope] = await readAgentSettings('claude', project, home);

  // v8 ignore next -- Claude always has a user scope.
  if (scope == null) {
    throw new Error('no user scope');
  }

  return scope;
};

const newProject = async (): Promise<Workspace> => {
  const tempDir = tmpdir();
  const home = await mkdtemp(join(tempDir, 'settings-home-'));
  const secondTempDir = tmpdir();
  const project = await mkdtemp(join(secondTempDir, 'settings-project-'));

  const workspace: Workspace = {
    home,
    project,
  };
  return workspace;
};

test('the project prompt is offered to exactly the agents that read one', () => {
  const sorted = [...projectScopedAgents]
    .sort((left, right) => {
      return left.localeCompare(right);
    });
  const secondSorted = [...projectScopedSettingsAgents]
    .sort((left, right) => {
      return left.localeCompare(right);
    });
  expect(sorted).toEqual(secondSorted);
});

test('the picker offers exactly the agents SURFACES covers', () => {
  const sorted = [...surfacedAgents]
    .sort((left, right) => {
      return left.localeCompare(right);
    });
  const secondSorted = [...settingsAgents]
    .sort((left, right) => {
      return left.localeCompare(right);
    });
  expect(sorted).toEqual(secondSorted);
});

describe('settingsSurfacesFor', () => {
  test('names the three files Claude Code merges', () => {
    const mapped = settingsSurfacesFor('claude', '/repo', '/home')
      .map((surface) => {
        return surface.path;
      });

    expect(mapped).toEqual([
      '/home/.claude/settings.json',
      '/repo/.claude/settings.json',
      '/repo/.claude/settings.local.json',
    ]);
  });

  test('drops the project scopes when no project is open', () => {
    const mapped = settingsSurfacesFor('claude', '', '/home')
      .map((surface) => {
        return surface.scope;
      });
    expect(mapped).toEqual(['user']);
  });

  test('marks every agent but Claude read-only, and names its format', () => {
    const every = settingsSurfacesFor('claude', '/repo', '/home')
      .every((surface) => {
        return surface.editable && surface.format === 'json';
      });
    expect(every).toBe(true);

    const settingsSurfaces = settingsSurfacesFor('codex', '/repo', '/home');

    expect(settingsSurfaces).toEqual([{
      scope: 'user',
      format: 'toml',
      editable: false,
      path: '/home/.codex/config.toml',
    }]);
  });

  test('offers nothing for an agent with no settings file of its own', () => {
    const agentSettings = hasAgentSettings('claude');
    expect(agentSettings).toBe(true);
    const copilotAgentSettings = hasAgentSettings('copilot');
    expect(copilotAgentSettings).toBe(false);
    const settingsSurfaces = settingsSurfacesFor('copilot', '/repo', '/home');
    expect(settingsSurfaces).toEqual([]);
    expect(surfacedAgents).toContain('claude');
    expect(surfacedAgents).not.toContain('copilot');
  });

  test('recognises only the three scopes', () => {
    const settingsScope = isSettingsScope('user');
    expect(settingsScope).toBe(true);
    const globalSettingsScope = isSettingsScope('global');
    expect(globalSettingsScope).toBe(false);
  });
});

describe('readAgentSettings', () => {
  test('reports a file that has never been written', async () => {
    const { home, project } = await newProject();
    const scope = await claudeUser(project, home);

    expect(scope.exists).toBe(false);
    expect(scope.readable).toBe(true);
    expect(scope.permissions.allow).toEqual([]);
    expect(scope.env).toEqual([]);
    expect(scope.preservedKeys).toEqual([]);
  });

  test('reads permissions, env and the keys it does not own', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.claude'), { recursive: true });

    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      permissions: {
        allow: ['Bash(ls:*)', 7],
        deny: ['Read(./secrets/**)'],
        ask: [],
        additionalDirectories: ['../shared'],
      },
      env: {
        ANTHROPIC_MODEL: 'opus',
        BROKEN: 3,
      },
      hooks: { Stop: [] },
      statusLine: { type: 'command' },
    }), 'utf8');

    const scope = await claudeUser(project, home);

    expect(scope.permissions.allow).toEqual(['Bash(ls:*)']);
    expect(scope.permissions.deny).toEqual(['Read(./secrets/**)']);
    expect(scope.permissions.additionalDirectories).toEqual(['../shared']);

    expect(scope.env).toEqual([{
      name: 'ANTHROPIC_MODEL',
      value: 'opus',
    }]);

    expect(scope.preservedKeys).toEqual([
      {
        name: 'hooks',
        value: 'Stop',
      },
      {
        name: 'statusLine',
        value: 'type',
      },
    ]);
  });

  test('a kept key reports what it holds, capped for a long one', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.claude'), { recursive: true });

    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      model: 'opus',
      retries: 3,
      verbose: true,
      missing: null,
      hooks: {
        PreToolUse: [],
        Stop: [],
      },
      marketplaces: ['one', 'two'],
      nested: [{ deep: true }],
      long: 'x'.repeat(90),
    }), 'utf8');

    const scope = await claudeUser(project, home);

    expect(scope.preservedKeys).toEqual([
      {
        name: 'model',
        value: 'opus',
      },
      {
        name: 'retries',
        value: '3',
      },
      {
        name: 'verbose',
        value: 'true',
      },
      {
        name: 'missing',
        value: 'null',
      },
      {
        name: 'hooks',
        value: 'PreToolUse, Stop',
      },
      {
        name: 'marketplaces',
        value: 'one, two',
      },
      {
        name: 'nested',
        value: '…',
      },
      {
        name: 'long',
        value: `${'x'.repeat(59)}…`,
      },
    ]);
  });

  test('marks a file that is not valid JSON as unreadable', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), '{ not json', 'utf8');

    const scope = await claudeUser(project, home);

    expect(scope.exists).toBe(true);
    expect(scope.readable).toBe(false);
  });

  test('treats a non-object and a missing permissions block as empty', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), '[1, 2]', 'utf8');
    const secondClaudeUser = (await claudeUser(project, home));
    expect(secondClaudeUser.readable).toBe(false);

    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      permissions: 'none',
      env: 'none',
    }), 'utf8');

    const scope = await claudeUser(project, home);

    expect(scope.permissions.allow).toEqual([]);
    expect(scope.env).toEqual([]);
  });
});

describe('readAgentSettings across agents', () => {
  test('returns three scopes with a project and one without', async () => {
    const { home, project } = await newProject();

    const agentSettings = (await readAgentSettings('claude', project, home));
    const mapped = agentSettings
      .map((scope) => {
        return scope.scope;
      });

    expect(mapped).toEqual([
      'user',
      'project',
      'local',
    ]);

    const claudeAgentSettings = (await readAgentSettings('claude', '', home));
    const secondMapped = claudeAgentSettings
      .map((scope) => {
        return scope.scope;
      });
    expect(secondMapped).toEqual(['user']);
  });

  test('names the sections and root keys a toml config holds', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.codex'), { recursive: true });

    const path = [
      '# a comment',
      '',
      'model = "gpt-5.4"',
      '[model_providers.openai]',
      'name = "OpenAI"',
      '[mcp_servers.webstorm]',
      'command = "/usr/local/bin/mcp"',
    ].join('\n');
    await writeFile(join(home, '.codex', 'config.toml'), path, 'utf8');

    const [scope] = await readAgentSettings('codex', project, home);

    expect(scope?.exists).toBe(true);
    expect(scope?.format).toBe('toml');
    expect(scope?.editable).toBe(false);

    expect(scope?.preservedKeys).toEqual([
      { name: 'model' },
      { name: 'model_providers' },
      { name: 'mcp_servers' },
    ]);
  });

  test('skips a malformed toml line and unwraps an array of tables', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.codex'), { recursive: true });

    const path = [
      '= orphaned',
      '[]',
      '[[profiles]]',
      'name = "one"',
    ].join('\n');
    await writeFile(join(home, '.codex', 'config.toml'), path, 'utf8');

    const [scope] = await readAgentSettings('codex', project, home);

    expect(scope?.preservedKeys).toEqual([{ name: 'profiles' }]);
  });

  test('reports a toml config that has never been written', async () => {
    const { home, project } = await newProject();
    const [scope] = await readAgentSettings('codex', project, home);

    expect(scope?.exists).toBe(false);
    expect(scope?.readable).toBe(true);
    expect(scope?.preservedKeys).toEqual([]);
  });

  test('refuses to write a surface whose schema is not Claude\'s', async () => {
    const { home, project } = await newProject();

    const scopeSettings = writeScopeSettings('user', project, EMPTY_PATCH, home, 'codex');

    await expect(scopeSettings)
      .rejects.toThrow('read-only');

    const localScopeSettings = writeScopeSettings('local', project, EMPTY_PATCH, home, 'codex');

    await expect(localScopeSettings)
      .rejects.toThrow('no settings file for that scope');
  });
});

describe('writeScopeSettings', () => {
  test('writes permissions and env, and keeps the keys it does not own', async () => {
    const { home, project } = await newProject();

    await mkdir(join(project, '.claude'), { recursive: true });

    await writeFile(join(project, '.claude', 'settings.json'), JSON.stringify({
      hooks: { Stop: ['echo done'] },
      permissions: { allow: ['Bash(old:*)'] },
    }), 'utf8');

    const written = await writeScopeSettings('project', project, {
      permissions: {
        allow: [
          '  Bash(git status:*)  ',
          'Bash(git status:*)',
          '',
        ],
        deny: [],
        ask: ['Bash(rm:*)'],
        additionalDirectories: [],
      },
      env: [
        {
          name: '  ANTHROPIC_MODEL  ',
          value: 'opus',
        },
        {
          name: '   ',
          value: 'ignored',
        },
      ],
    }, home);

    expect(written.permissions.allow).toEqual(['Bash(git status:*)']);
    expect(written.permissions.ask).toEqual(['Bash(rm:*)']);

    expect(written.env).toEqual([{
      name: 'ANTHROPIC_MODEL',
      value: 'opus',
    }]);

    const raw = await readFile(join(project, '.claude', 'settings.json'), 'utf8');

    expect(raw).toContain('"hooks"');
    const endsWith = raw.endsWith('\n');
    expect(endsWith).toBe(true);
  });

  test('creates the folder and file for a scope that has none', async () => {
    const { home, project } = await newProject();
    const written = await writeScopeSettings('local', project, {
      ...EMPTY_PATCH,
      permissions: {
        ...EMPTY_PATCH.permissions,
        deny: ['Read(./.env)'],
      },
    }, home);

    expect(written.exists).toBe(true);
    expect(written.permissions.deny).toEqual(['Read(./.env)']);
  });

  test('drops both blocks when they are emptied', async () => {
    const { home, project } = await newProject();

    await mkdir(join(home, '.claude'), { recursive: true });

    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({
      permissions: { allow: ['Bash(ls:*)'] },
      env: { A: 'b' },
      model: 'opus',
    }), 'utf8');

    const written = await writeScopeSettings('user', project, EMPTY_PATCH, home);

    expect(written.permissions.allow).toEqual([]);
    expect(written.env).toEqual([]);

    expect(written.preservedKeys).toEqual([{
      name: 'model',
      value: 'opus',
    }]);
  });

  test('refuses a project scope with no project and a file it cannot parse', async () => {
    const { home, project } = await newProject();

    const scopeSettings = writeScopeSettings('project', '', EMPTY_PATCH, home);

    await expect(scopeSettings)
      .rejects.toThrow('Select a project');

    await mkdir(join(project, '.claude'), { recursive: true });
    await writeFile(join(project, '.claude', 'settings.json'), '{ broken', 'utf8');

    const projectScopeSettings = writeScopeSettings('project', project, EMPTY_PATCH, home);

    await expect(projectScopeSettings)
      .rejects.toThrow('not valid JSON');
  });

  test('caps a runaway rule list and drops an overlong rule', async () => {
    const { home, project } = await newProject();
    const written = await writeScopeSettings('user', project, {
      ...EMPTY_PATCH,
      permissions: {
        ...EMPTY_PATCH.permissions,
        allow: [
          'x'.repeat(401),
          ...Array.from({ length: 600 }, (_, index) => {
            return `Bash(cmd${String(index)}:*)`;
          }),
        ],
      },
    }, home);

    expect(written.permissions.allow).toHaveLength(500);
    expect(written.permissions.allow).not.toContain('x'.repeat(401));
  });
});

test('a sibling profile reads its user settings from its own config dir', () => {
  const mapped = settingsSurfacesFor('claude', '/repo', '/home', '/home/.claude-personal')
    .map((surface) => {
      return surface.path;
    });

  expect(mapped).toEqual([
    '/home/.claude-personal/settings.json',
    '/repo/.claude/settings.json',
    '/repo/.claude/settings.local.json',
  ]);
});
