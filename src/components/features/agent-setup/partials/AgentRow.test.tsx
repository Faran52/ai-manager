import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { AgentRow } from './AgentRow';

import type { AgentSetup, SetupFinding } from '@services/agents/agentsService';

const PROJECT = '/Users/dev/project';
const nowMs = Date.parse('2026-01-02T00:00:00Z');
const modifiedMs = Date.parse('2026-01-01T00:00:00Z');

const noop = (): void => {
  return undefined;
};

const FINDING: SetupFinding = {
  agent: 'claude',
  kind: 'hook',
  problem: 'hookMissing',
  detail: '/gone.sh',
};

const setup = (overrides: Partial<AgentSetup> = {}): AgentSetup => {
  const agentSetup: AgentSetup = {
    agent: 'claude',
    mcpServers: [],
    rules: [],
    modelAuth: {
      format: 'claude',
      model: undefined,
      authMethod: 'none',
    },
    ...overrides,
  };
  return agentSetup;
};

const renderRow = (
  agentSetup: AgentSetup,
  props: Partial<Parameters<typeof AgentRow>[0]> = {},
): void => {
  render(
    <ul>
      <AgentRow
        setup={agentSetup}
        projectPath={PROJECT}
        findings={[]}
        nowMs={nowMs}
        open={false}
        onToggle={noop}
        onOpenPlugins={noop}
        onOpenSettings={noop}
        {...props}
      />
    </ul>,
  );
};

const summaryOf = (agent: string): string | null | undefined => {
  return document.querySelector(`[data-agent="${agent}"] [data-summary]`)?.textContent;
};

test('sums the agent up in one sentence, with no figure for what it does not record', () => {
  renderRow(setup({
    mcpServers: [{
      name: 'context7',
      scope: 'user',
      source: '/home/.claude.json',
      command: undefined,
    }],
    rules: [
      {
        path: `${PROJECT}/CLAUDE.md`,
        scope: 'project',
        bytes: 552,
        modifiedMs,
      },
      {
        path: `${PROJECT}/docs/CLAUDE.md`,
        scope: 'project',
        bytes: 552,
        modifiedMs,
      },
    ],
    plugins: [true, false]
      .map((enabled) => {
        const entry = {
          id: `${enabled ? 'review' : 'sleeping'}@official`,
          marketplace: 'official',
          scope: 'user',
          enabled,
          version: '1.0.0',
          knownMarketplace: true,
        } as const;
        return entry;
      }),
  }));

  const summary = summaryOf('claude');
  expect(summary).toBe('1 MCP server, 2 rules files, 1 of 2 plugins on');
});

test('leaves the sentence out where the agent records nothing', () => {
  renderRow(setup({ agent: 'cursor' }));

  const summary = summaryOf('cursor');
  expect(summary).toBeUndefined();
});

test('keeps the detail out of the table until the row is opened', () => {
  renderRow(setup({
    mcpServers: [{
      name: 'context7',
      scope: 'user',
      source: '/home/.claude.json',
      command: undefined,
    }],
  }));

  const context7Text = screen.queryByText('context7');
  expect(context7Text).toBeNull();
});

test('names each server with its scope, and keeps the file it came from behind it', () => {
  renderRow(
    setup({
      mcpServers: [{
        name: 'context7',
        scope: 'user',
        source: '/Users/dev/.claude.json',
        command: undefined,
      }],
    }),
    { open: true },
  );

  const context7Text = screen.getByText('context7');
  expect(context7Text).toBeDefined();
  const userText = screen.getByText('user');
  expect(userText).toBeDefined();
  const titleUsersDev = document.querySelector('[title="/Users/dev/.claude.json"]');
  expect(titleUsersDev).not.toBeNull();
});

test('prefers the launch command over the file when a server records one', () => {
  renderRow(
    setup({
      mcpServers: [{
        name: 'webstorm',
        scope: 'user',
        source: '/Users/dev/.claude.json',
        command: 'npx -y @jetbrains/mcp-proxy',
      }],
    }),
    { open: true },
  );

  const titleNpxY = document.querySelector('[title="npx -y @jetbrains/mcp-proxy"]');
  expect(titleNpxY).not.toBeNull();
});

test('sizes and ages a rules file, and calls out an empty one', () => {
  renderRow(
    setup({
      rules: [
        {
          path: `${PROJECT}/CLAUDE.md`,
          scope: 'project',
          bytes: 552,
          modifiedMs,
        },
        {
          path: '/Users/dev/.claude/CLAUDE.md',
          scope: 'user',
          bytes: 0,
          modifiedMs,
        },
      ],
    }),
    { open: true },
  );

  const claudeMdText = screen.getByText('CLAUDE.md');
  expect(claudeMdText).toBeDefined();
  const claudeClaudeMdText = screen.getByText('~/.claude/CLAUDE.md');
  expect(claudeClaudeMdText).toBeDefined();
  const bText = screen.getByText(/552B/u);
  expect(bText).toBeDefined();
  const emptyText = screen.getByText(/empty/u);
  expect(emptyText).toBeDefined();
});

test('leaves out a group the agent records nothing for', () => {
  renderRow(
    setup({
      agent: 'cursor',
      rules: [{
        path: `${PROJECT}/.cursorrules`,
        scope: 'project',
        bytes: 210,
        modifiedMs,
      }],
      modelAuth: { format: 'cursor' },
    }),
    { open: true },
  );

  const cursorrulesText = screen.getByText('.cursorrules');
  expect(cursorrulesText).toBeDefined();
  const mcpServersText = screen.queryByText('MCP servers');
  expect(mcpServersText).toBeNull();
  const modelText = screen.queryByText('Model');
  expect(modelText).toBeNull();
  const noneText = screen.queryByText('None');
  expect(noneText).toBeNull();
});

test('names the provider and credential the agent records', () => {
  renderRow(
    setup({
      agent: 'codex',
      modelAuth: {
        format: 'codex',
        model: 'gpt-5.4',
        provider: 'openai',
        authMethod: 'api-key',
      },
    }),
    { open: true },
  );

  const gptText = screen.getByText('gpt-5.4');
  expect(gptText).toBeDefined();
  const openaiText = screen.getByText('openai');
  expect(openaiText).toBeDefined();
  const apiKeyText = screen.getByText('API key');
  expect(apiKeyText).toBeDefined();
});

test('says nothing about credentials where the agent reports none', () => {
  renderRow(setup({
    agent: 'copilot',
    modelAuth: {
      format: 'copilot',
      model: 'sonnet',
    },
  }), { open: true });

  const sonnetText = screen.getByText('sonnet');
  expect(sonnetText).toBeDefined();
  const noCredentialsText = screen.queryByText('No credentials');
  expect(noCredentialsText).toBeNull();
});

test('shows each problem without opening the card, beside the way to fix it', async () => {
  const onOpenSettings = vi.fn();

  renderRow(setup(), {
    findings: [FINDING],
    untrusted: true,
    onOpenSettings,
  });

  const count = screen.getByText('2 problems');
  const hookText = screen.getByText('Hook script is missing or not executable');
  const trustText = screen.getByText('Claude Code does not trust this project yet');
  expect(count).toBeDefined();
  expect(hookText).toBeDefined();
  expect(trustText).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Open settings' }));
  expect(onOpenSettings).toHaveBeenCalledOnce();
});

test('says a card with nothing wrong is healthy', () => {
  renderRow(setup());

  const healthyText = screen.getByText('Healthy');
  expect(healthyText).toBeDefined();
});

test('names every server of a crowded agent rather than cutting the list', () => {
  renderRow(
    setup({
      mcpServers: Array.from({ length: 12 }, (_, index) => {
        const entry = {
          name: `server-${String(index)}`,
          scope: 'user' as const,
          source: '/Users/dev/.claude.json',
          command: undefined,
        };
        return entry;
      }),
    }),
    { open: true },
  );

  const serverText = screen.getByText('server-0');
  expect(serverText).toBeDefined();
  const secondServerText = screen.getByText('server-11');
  expect(secondServerText).toBeDefined();
});

test('offers the plugin table to claude alone', () => {
  renderRow(setup(), { open: true });

  const pluginsButton = screen.getByRole('button', { name: 'Plugins' });
  expect(pluginsButton).toBeDefined();
});

test('offers no plugin table to an agent that has none', () => {
  renderRow(setup({ agent: 'codex' }), { open: true });

  const pluginsButton = screen.queryByRole('button', { name: 'Plugins' });
  expect(pluginsButton).toBeNull();
});

test('reports a click and leaves the open state to the panel', async () => {
  const onToggle = vi.fn();

  renderRow(setup(), { onToggle });

  await userEvent.click(screen.getByRole('button', { expanded: false }));

  expect(onToggle).toHaveBeenCalledTimes(1);
});

test('says whether the card is open', () => {
  renderRow(setup(), { open: true });

  const openToggle = screen.getByRole('button', { name: /Claude Code/, expanded: true });
  expect(openToggle).toBeDefined();
});

test('hands the plugin table to the panel rather than nesting it', async () => {
  const onOpenPlugins = vi.fn();

  renderRow(setup(), {
    open: true,
    onOpenPlugins,
  });

  await userEvent.click(screen.getByRole('button', { name: 'Plugins' }));

  expect(onOpenPlugins).toHaveBeenCalledTimes(1);
});

test('offers configuration to an agent that keeps a settings file', () => {
  renderRow(setup(), { open: true });

  const settingsButton = screen.getByRole('button', { name: 'Settings' });
  expect(settingsButton).toBeDefined();
});

test('offers no configuration to an agent with no settings file of its own', () => {
  renderRow(setup({ agent: 'cursor' }), { open: true });

  const settingsButton = screen.queryByRole('button', { name: 'Settings' });
  expect(settingsButton).toBeNull();
});

test('hands the settings screen to the panel rather than nesting it', async () => {
  const onOpenSettings = vi.fn();

  renderRow(setup(), {
    open: true,
    onOpenSettings,
  });

  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

  expect(onOpenSettings).toHaveBeenCalledTimes(1);
});

test('names a sibling profile card and offers its own plugin table', () => {
  renderRow(setup({ profile: 'Personal' }), { open: true });

  const claudeCodePersonalText = screen.getByText('Claude Code Personal');
  expect(claudeCodePersonalText).toBeDefined();
  const pluginsButton = screen.getByRole('button', { name: 'Plugins' });
  expect(pluginsButton).toBeDefined();
});
