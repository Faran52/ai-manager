import {
  chmod,
  mkdir,
  mkdtemp,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import { newClaudeWorkspace } from '@mocks/agentWorkspaceFixtures';

import { validateAgentSetup } from './validationUtils';

const userSettings = async (home: string, settings: object): Promise<void> => {
  await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify(settings));
};

const projectSettings = async (project: string, settings: object): Promise<void> => {
  await writeFile(join(project, '.claude', 'settings.json'), JSON.stringify(settings));
};

const hook = (command: string): object => {
  const value: object = {
    hooks: {
      SessionStart: [{
        matcher: 'startup',
        hooks: [{
          type: 'command',
          command,
        }],
      }],
    },
  };
  return value;
};

describe('validateAgentSetup', () => {
  test('reports nothing for a healthy setup', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');
    const script = join(project, 'run.sh');

    await writeFile(script, '#!/bin/sh\n');
    await chmod(script, 0o755);
    await userSettings(home, hook(`'${script}' --flag`));

    const agentSetup = await validateAgentSetup('claude', project, home);
    expect(agentSetup).toEqual([]);
  });

  test('reports a hook script that is missing', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await userSettings(home, hook(`${join(project, 'gone.sh')} --flag`));

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'hook',
        detail: join(project, 'gone.sh'),
      }),
    ]);
  });

  test('reports a hook script that is not executable', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');
    const script = join(project, 'run.sh');

    await writeFile(script, '#!/bin/sh\n');
    await chmod(script, 0o644);
    await userSettings(home, hook(`"${script}"`));

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'hook',
        detail: script,
      }),
    ]);
  });

  test('ignores a hook that runs a command found on PATH', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await userSettings(home, hook('echo hello'));

    const agentSetup = await validateAgentSetup('claude', project, home);
    expect(agentSetup).toEqual([]);
  });

  test('reports a plugin enabled from an unknown marketplace', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await writeFile(
      join(home, '.claude', 'plugins', 'known_marketplaces.json'),
      JSON.stringify({ official: {} }),
    );

    await userSettings(home, {
      enabledPlugins: {
        'good@official': true,
        'orphan@vanished': true,
      },
    });

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'plugin',
        detail: 'orphan@vanished',
      }),
    ]);
  });

  test('accepts the plugins Claude Code ships with', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await userSettings(home, { enabledPlugins: { 'claude-platform@builtin': true } });

    const agentSetup = await validateAgentSetup('claude', project, home);
    expect(agentSetup).toEqual([]);
  });

  test('accepts a marketplace declared only in settings', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await userSettings(home, {
      enabledPlugins: { 'local@extra': true },
      extraKnownMarketplaces: {
        extra: {
          source: {
            source: 'github',
            repo: 'a/b',
          },
        },
      },
    });

    const agentSetup = await validateAgentSetup('claude', project, home);
    expect(agentSetup).toEqual([]);
  });

  test('reports a marketplace folder that no longer resolves', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await mkdir(join(project, 'plugins', 'present'), { recursive: true });

    await projectSettings(project, {
      extraKnownMarketplaces: {
        present: {
          source: {
            source: 'directory',
            path: './plugins/present',
          },
        },
        local: {
          source: {
            source: 'directory',
            path: './plugins/local',
          },
        },
        remote: {
          source: {
            source: 'github',
            repo: 'a/b',
          },
        },
      },
    });

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'marketplace',
        detail: `local → ${join(project, 'plugins', 'local')}`,
      }),
    ]);
  });

  test('reports a project MCP server that was never approved', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await writeFile(join(project, '.mcp.json'), JSON.stringify({
      mcpServers: {
        approved: {},
        refused: {},
        pending: {},
      },
    }));

    await writeFile(join(home, '.claude.json'), JSON.stringify({
      projects: {
        [project]: {
          enabledMcpjsonServers: ['approved'],
          disabledMcpjsonServers: ['refused'],
        },
      },
    }));

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'mcp',
        detail: 'pending',
      }),
    ]);
  });

  test('takes a decision about a project MCP server from any settings file', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await writeFile(join(project, '.mcp.json'), JSON.stringify({
      mcpServers: {
        user: {},
        local: {},
        refused: {},
        pending: {},
      },
    }));

    await userSettings(home, { enabledMcpjsonServers: ['user'] });
    await projectSettings(project, { disabledMcpjsonServers: ['refused'] });

    await writeFile(
      join(project, '.claude', 'settings.local.json'),
      JSON.stringify({ enabledMcpjsonServers: ['local'] }),
    );

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([expect.objectContaining({ detail: 'pending' })]);
  });

  test.each([
    { enabledMcpjsonServers: ['shared'] },
    { enableAllProjectMcpServers: true },
  ])('counts an approval in the shared project file only once the folder is trusted: %o', async (settings) => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await writeFile(join(project, '.mcp.json'), JSON.stringify({ mcpServers: { shared: {} } }));
    await projectSettings(project, settings);

    const untrusted = await validateAgentSetup('claude', project, home);

    expect(untrusted).toEqual([expect.objectContaining({ detail: 'shared' })]);

    await writeFile(join(home, '.claude.json'), JSON.stringify({
      projects: { [project]: { hasTrustDialogAccepted: true } },
    }));

    const trusted = await validateAgentSetup('claude', project, home);

    expect(trusted).toEqual([]);
  });

  test('reports nothing when a project declares no MCP servers', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await writeFile(join(project, '.mcp.json'), JSON.stringify({ other: {} }));

    const agentSetup = await validateAgentSetup('claude', project, home);
    expect(agentSetup).toEqual([]);
  });

  test('reads past every shape a hand-edited settings file can take', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await userSettings(home, {
      hooks: {
        NotAnArray: { matcher: 'x' },
        Empty: [{ matcher: 'x' }],
        Wrong: [
          42,
          { hooks: 'no' },
          { hooks: [
            17,
            { type: 'command' },
            { command: 9 },
          ] },
        ],
        Unterminated: [{ hooks: [{ command: '"/never/closed' }] }],
      },
      enabledPlugins: { 'no-marketplace-suffix': true },
      extraKnownMarketplaces: {
        notAnObject: 'text',
        bare: {},
        sourceless: { source: 'text' },
        pathless: { source: { source: 'directory' } },
      },
    });

    const agentSetup = await validateAgentSetup('claude', project, home);
    expect(agentSetup).toEqual([]);
  });

  test('resolves an absolute marketplace path as given', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await projectSettings(project, {
      extraKnownMarketplaces: {
        gone: {
          source: {
            source: 'directory',
            path: '/absolutely/not/here',
          },
        },
      },
    });

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'marketplace',
        detail: 'gone → /absolutely/not/here',
      }),
    ]);
  });

  test('ignores an approval list that is not a list of names', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');

    await writeFile(join(project, '.mcp.json'), JSON.stringify({ mcpServers: { pending: {} } }));

    await writeFile(join(home, '.claude.json'), JSON.stringify({
      projects: {
        [project]: {
          enabledMcpjsonServers: [7, 'other'],
          disabledMcpjsonServers: 'nope',
        },
      },
    }));

    const agentSetup = await validateAgentSetup('claude', project, home);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'mcp',
        detail: 'pending',
      }),
    ]);
  });
});

describe('codex', () => {
  const codexHome = async (config: string): Promise<string> => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'validate-codex-'));

    await mkdir(join(root, '.codex'), { recursive: true });
    await writeFile(join(root, '.codex', 'config.toml'), config);

    return root;
  };

  test('reports a server whose command is not there', async () => {
    const path = [
      '[mcp_servers.ghost]',
      'command = "/nowhere/ghost-server"',
      'args = []',
    ].join('\n');
    const home = await codexHome(path);

    const agentSetup = await validateAgentSetup('codex', '/repo', home);

    expect(agentSetup).toEqual([{
      agent: 'codex',
      kind: 'mcp',
      problem: 'serverMissing',
      detail: 'ghost → /nowhere/ghost-server',
    }]);
  });

  test('accepts a server whose command is there and runnable', async () => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'validate-codex-bin-'));
    const binary = join(root, 'real-server');

    await writeFile(binary, '#!/bin/sh\n');
    await chmod(binary, 0o755);

    const home = await codexHome(`[mcp_servers.real]\ncommand = "${binary}"\n`);

    const agentSetup = await validateAgentSetup('codex', '/repo', home);
    expect(agentSetup).toEqual([]);
  });

  test('reports a command that exists but cannot be run', async () => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'validate-codex-noexec-'));
    const binary = join(root, 'not-runnable');

    await writeFile(binary, 'text');
    await chmod(binary, 0o644);

    const home = await codexHome(`[mcp_servers.blocked]\ncommand = "${binary}"\n`);

    const agentSetup = await validateAgentSetup('codex', '/repo', home);
    expect(agentSetup).toHaveLength(1);
  });

  test('leaves a server the config turned off alone', async () => {
    const path = [
      '[mcp_servers.off]',
      'command = "/nowhere/off-server"',
      'enabled = false',
    ].join('\n');
    const home = await codexHome(path);

    const agentSetup = await validateAgentSetup('codex', '/repo', home);
    expect(agentSetup).toEqual([]);
  });

  test('leaves a server with no local command to check', async () => {
    const path = [
      '[mcp_servers.remote]',
      'url = "http://127.0.0.1:1234/stream"',
      '',
      '[mcp_servers.on_path]',
      'command = "uvx"',
      '',
      '[mcp_servers.relative]',
      'command = "./Some App/bin/server"',
      'cwd = "."',
    ].join('\n');
    const home = await codexHome(path);

    const agentSetup = await validateAgentSetup('codex', '/repo', home);
    expect(agentSetup).toEqual([]);
  });

  test('never reads an env block as though it were the server', async () => {
    const path = [
      '[mcp_servers.node_repl]',
      'command = "/nowhere/node_repl"',
      '',
      '[mcp_servers.node_repl.env]',
      'NODE_REPL_NODE_PATH = "/nowhere/also-missing"',
      'command = "/nowhere/not-the-command"',
    ].join('\n');
    const home = await codexHome(path);
    const findings = await validateAgentSetup('codex', '/repo', home);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.detail).toBe('node_repl → /nowhere/node_repl');
  });

  test('reads a server whose name the config quoted', async () => {
    const path = [
      '[mcp_servers."my server"]',
      'command = "/nowhere/quoted"',
    ].join('\n');
    const home = await codexHome(path);

    const agentSetup = (await validateAgentSetup('codex', '/repo', home));

    expect(agentSetup[0]?.detail)
      .toBe('my server → /nowhere/quoted');
  });

  test('reports nothing when there is no codex config at all', async () => {
    const tempDir = tmpdir();
    const empty = await mkdtemp(join(tempDir, 'validate-codex-none-'));

    const agentSetup = await validateAgentSetup('codex', '/repo', empty);
    expect(agentSetup).toEqual([]);
  });

  test('reports nothing for an agent with no validator', async () => {
    const secondCodexHome = await codexHome('');
    const agentSetup = await validateAgentSetup('cursor', '/repo', secondCodexHome);
    expect(agentSetup).toEqual([]);
  });

  test('keeps other sections of the config out of the servers', async () => {
    const path = [
      '[model]',
      'command = "/nowhere/not-a-server"',
      '',
      '[mcp_servers.real]',
      'command = "/nowhere/real-server"',
      '',
      '[shell_environment_policy.set]',
      'command = "/nowhere/also-not-a-server"',
    ].join('\n');
    const home = await codexHome(path);
    const findings = await validateAgentSetup('codex', '/repo', home);

    expect(findings).toHaveLength(1);
    expect(findings[0]?.detail).toBe('real → /nowhere/real-server');
  });

  test('says nothing about a command whose quoting never closed', async () => {
    const home = await codexHome('[mcp_servers.odd]\ncommand = "/nowhere/unclosed\n');

    const agentSetup = await validateAgentSetup('codex', '/repo', home);
    expect(agentSetup).toEqual([]);
  });

  test('treats any enabled value other than false as on', async () => {
    const path = [
      '[mcp_servers.on]',
      'command = "/nowhere/on-server"',
      'enabled = true',
    ].join('\n');
    const home = await codexHome(path);

    const agentSetup = await validateAgentSetup('codex', '/repo', home);
    expect(agentSetup).toHaveLength(1);
  });
});

describe('validateAgentSetup for a sibling Claude profile', () => {
  test('reads that config dir and tags each finding with the profile', async () => {
    const { home, project } = await newClaudeWorkspace('validate-');
    const personal = join(home, '.claude-personal');

    await mkdir(personal, { recursive: true });
    const goneShHook = hook(`${join(project, 'gone.sh')} --flag`);
    await writeFile(join(personal, 'settings.json'), JSON.stringify(goneShHook));

    const agentSetup = await validateAgentSetup('claude', project, home, personal);

    expect(agentSetup).toEqual([
      expect.objectContaining({
        kind: 'hook',
        profile: 'Personal',
        detail: join(project, 'gone.sh'),
      }),
    ]);
  });
});
