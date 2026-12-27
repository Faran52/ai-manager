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
  summary: 'Hook script is missing or not executable',
  detail: '/gone.sh',
};

const setup = (overrides: Partial<AgentSetup> = {}): AgentSetup => {
  return {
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
  return document.querySelector(`[data-agent="${agent}"] button`)?.textContent;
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
    plugins: [true, false].map((enabled) => {
      return {
        id: `${enabled ? 'review' : 'sleeping'}@official`,
        marketplace: 'official',
        scope: 'user',
        enabled,
        version: '1.0.0',
        knownMarketplace: true,
      };
    }),
  }));

  expect(summaryOf('claude')).toBe('Claude Code1 MCP server, 2 rules files, 1 of 2 plugins on');
});

test('leaves the sentence out where the agent records nothing', () => {
  renderRow(setup({ agent: 'cursor' }));

  expect(summaryOf('cursor')).toBe('Cursor');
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

  expect(screen.queryByText('context7')).toBeNull();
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

  expect(screen.getByText('context7')).toBeDefined();
  expect(screen.getByText('user')).toBeDefined();
  expect(document.querySelector('[title="/Users/dev/.claude.json"]')).not.toBeNull();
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

  expect(document.querySelector('[title="npx -y @jetbrains/mcp-proxy"]')).not.toBeNull();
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

  expect(screen.getByText('CLAUDE.md')).toBeDefined();
  expect(screen.getByText('~/.claude/CLAUDE.md')).toBeDefined();
  expect(screen.getByText(/552B/u)).toBeDefined();
  expect(screen.getByText(/empty/u)).toBeDefined();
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

  expect(screen.getByText('.cursorrules')).toBeDefined();
  expect(screen.queryByText('MCP servers')).toBeNull();
  expect(screen.queryByText('Model')).toBeNull();
  expect(screen.queryByText('None')).toBeNull();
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

  expect(screen.getByText('gpt-5.4')).toBeDefined();
  expect(screen.getByText('openai')).toBeDefined();
  expect(screen.getByText('API key')).toBeDefined();
});

test('says nothing about credentials where the agent reports none', () => {
  renderRow(setup({
    agent: 'copilot',
    modelAuth: {
      format: 'copilot',
      model: 'sonnet',
    },
  }), { open: true });

  expect(screen.getByText('sonnet')).toBeDefined();
  expect(screen.queryByText('No credentials')).toBeNull();
});

test('leads the pane with why the row is flagged', () => {
  renderRow(setup(), {
    findings: [FINDING],
    open: true,
  });

  expect(screen.getByText('Problem')).toBeDefined();
  expect(screen.getByText('Hook script is missing or not executable')).toBeDefined();
});

test('marks a flagged row and says why for a screen reader', () => {
  renderRow(setup(), { findings: [FINDING] });

  expect(screen.getByText('Check setup')).toBeDefined();
});

test('names every server of a crowded agent rather than cutting the list', () => {
  renderRow(
    setup({
      mcpServers: Array.from({ length: 12 }, (_, index) => {
        return {
          name: `server-${String(index)}`,
          scope: 'user' as const,
          source: '/Users/dev/.claude.json',
          command: undefined,
        };
      }),
    }),
    { open: true },
  );

  expect(screen.getByText('server-0')).toBeDefined();
  expect(screen.getByText('server-11')).toBeDefined();
});

test('offers the plugin table to claude alone', () => {
  renderRow(setup(), { open: true });

  expect(screen.getByRole('button', { name: 'Plugins' })).toBeDefined();
});

test('offers no plugin table to an agent that has none', () => {
  renderRow(setup({ agent: 'codex' }), { open: true });

  expect(screen.queryByRole('button', { name: 'Plugins' })).toBeNull();
});

test('reports a click and leaves the open state to the panel', async () => {
  const onToggle = vi.fn();

  renderRow(setup(), { onToggle });

  await userEvent.click(screen.getByRole('button', { expanded: false }));

  expect(onToggle).toHaveBeenCalledTimes(1);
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

  expect(screen.getByRole('button', { name: 'Settings' })).toBeDefined();
});

test('offers no configuration to an agent with no settings file of its own', () => {
  renderRow(setup({ agent: 'cursor' }), { open: true });

  expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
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

  expect(screen.getByText('Claude Code Personal')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Plugins' })).toBeDefined();
});
