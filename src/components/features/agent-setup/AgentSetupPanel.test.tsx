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

import { stubRequests } from '@mocks/desktopBindings';

import { AgentSetupPanel } from './AgentSetupPanel';

import type { AgentSetup } from '@services/agents/agentsService';
import type { ComponentProps } from 'react';

const PROJECT = '/Users/dev/Projects/app';

const rule = (path: string, bytes = 4): AgentSetup['rules'][number] => {
  const value: AgentSetup['rules'][number] = {
    path,
    scope: 'project',
    bytes,
    modifiedMs: 0,
  };
  return value;
};

const noToggle = (): Promise<void> => {
  return Promise.resolve();
};

const noRetry = (): void => {
  return undefined;
};

const expand = async (label: RegExp): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: label }));
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const setup = (agent: AgentSetup['agent'], overrides: Partial<AgentSetup> = {}): AgentSetup => {
  const agentSetup: AgentSetup = {
    agent,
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

test('lists every configured agent with its servers and rules', async () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', {
      mcpServers: [{
        name: 'context7',
        scope: 'user',
        source: '/home/.claude.json',
        command: undefined,
      }],
      rules: [rule(`${PROJECT}/CLAUDE.md`, 10)],
    }),
    setup('codex', {
      mcpServers: [{
        name: 'webstorm',
        scope: 'user',
        source: '/home/.codex/config.toml',
        command: undefined,
      }],
    }),
    setup('cursor'),
  ];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      setups={setups}
    />,
  );

  await expand(/Claude Code/u);

  const configuredAgentsLookHeading = screen.getByRole('heading', { name: 'Configured agents look healthy' });
  expect(configuredAgentsLookHeading).toBeDefined();
  const claudeCodeText = screen.getByText('Claude Code');
  expect(claudeCodeText).toBeDefined();
  const codexCliText = screen.getByText('Codex CLI');
  expect(codexCliText).toBeDefined();
  const cursorText = screen.queryByText(/Cursor/u);
  expect(cursorText).toBeNull();
  const context7Text = screen.getByText('context7');
  expect(context7Text).toBeDefined();
  const claudeMdText = screen.getByText('CLAUDE.md');
  expect(claudeMdText).toBeDefined();
});

test('reports every project with none selected, and claims no trust for them', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: false,
    trusted: false,
    onboarded: false,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', { rules: [rule('/Users/dev/.claude/CLAUDE.md')] }),
  ];

  render(
    <AgentSetupPanel
      projectSelected={false}
      status="ready"
      trust={trust}
      projectPath=""
      setups={setups}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
    />,
  );

  const noProjectSelectedText = screen.queryByText('No project selected');
  expect(noProjectSelectedText).toBeNull();
  const projectLocationUnknownText = screen.queryByText('Project location unknown');
  expect(projectLocationUnknownText).toBeNull();
  const problemElement = document.querySelector('[data-problem]');
  expect(problemElement).toBeNull();
});

test('says the location is unknown when the project has no folder', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [setup('claude')];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath=""
      setups={setups}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
    />,
  );

  const projectLocationUnknownText = screen.getByText('Project location unknown');
  expect(projectLocationUnknownText).toBeDefined();
  const noAgentSetupText = screen.queryByText('No agent setup found');
  expect(noAgentSetupText).toBeNull();
});

test('waits on the read behind the panel', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [setup('claude')];

  render(
    <AgentSetupPanel
      projectSelected
      status="loading"
      trust={trust}
      projectPath={PROJECT}
      setups={setups}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
    />,
  );

  const loadingHealthText = screen.getByText('Loading health');
  expect(loadingHealthText).toBeDefined();
  const configuredAgentsLookText = screen.queryByText('Configured agents look healthy');
  expect(configuredAgentsLookText).toBeNull();
});

test('says so where no agent is set up, and names none', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [setup('claude'), setup('codex')];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      setups={setups}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
    />,
  );

  const emptyText = screen.getByText('No agents set up yet');
  expect(emptyText).toBeDefined();
  const agentText = screen.queryByText(/Claude Code|Codex CLI/u);
  expect(agentText).toBeNull();
  const agentList = document.querySelector('[data-agent-list]');
  expect(agentList).toBeNull();
});

test('orders flagged agents first, then healthy, and leaves out the rest', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('codex', { rules: [rule(`${PROJECT}/AGENTS.md`, 4)] }),
    setup('claude', { rules: [rule(`${PROJECT}/CLAUDE.md`, 3)] }),
    setup('cursor'),
  ];
  const findings: ComponentProps<typeof AgentSetupPanel>['findings'] = [{
    agent: 'codex',
    kind: 'hook',
    problem: 'hookMissing',
    detail: '/gone.sh',
  }];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      setups={setups}
      findings={findings}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
    />,
  );

  const order = [...document.querySelectorAll('[data-agent]')]
    .map((card) => {
      return card.getAttribute('data-agent');
    });

  const cursorText = screen.queryByText(/Cursor/u);
  expect(cursorText).toBeNull();
  const agentNeedsAttentionText = screen.getByText('1 agent needs attention');
  expect(agentNeedsAttentionText).toBeDefined();
  expect(order).toEqual(['codex', 'claude']);
});

test('flags an agent that a setup finding names', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', { rules: [rule(`${PROJECT}/CLAUDE.md`, 3)] }),
  ];
  const findings: ComponentProps<typeof AgentSetupPanel>['findings'] = [{
    agent: 'claude',
    kind: 'mcp',
    problem: 'serverUnapproved',
    detail: 'pending',
  }];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      setups={setups}
      findings={findings}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
    />,
  );

  const problemText = screen.getByText('1 problem');
  expect(problemText).toBeDefined();
});

test('leads with each problem and the way to its settings', async () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const findings: ComponentProps<typeof AgentSetupPanel>['findings'] = [{
    agent: 'claude',
    kind: 'hook',
    problem: 'hookMissing',
    detail: '/gone.sh',
  }];
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', { rules: [rule(`${PROJECT}/CLAUDE.md`, 3)] }),
  ];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      findings={findings}
      setups={setups}
    />,
  );

  const claudeCodeHookText = screen.getByText('Hook script is missing or not executable');
  expect(claudeCodeHookText).toBeDefined();
  const goneShText = screen.getByText('/gone.sh');
  expect(goneShText).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Open settings' }));

  const settingsDialog = screen.getByRole('dialog', { name: 'Settings' });
  expect(settingsDialog).toBeDefined();
});

test('opens the plugin table in a dialog and closes it again', async () => {
  stubRequests(vi.fn(() => {
    const response = { costs: [] };
    return Promise.resolve(response);
  }));

  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [setup('claude', {
    plugins: [{
      id: 'review@official',
      marketplace: 'official',
      scope: 'user',
      enabled: true,
      version: '1.0.0',
      knownMarketplace: true,
    }],
  })];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      setups={setups}
    />,
  );

  await expand(/Claude Code/u);
  await userEvent.click(screen.getByRole('button', { name: 'Plugins' }));

  const reviewSwitch = await screen.findByRole('switch', { name: 'review' });
  expect(reviewSwitch).toBeDefined();

  await userEvent.keyboard('{Escape}');

  await waitFor(() => {
    const switchReviewSwitch = screen.queryByRole('switch', { name: 'review' });
    expect(switchReviewSwitch).toBeNull();
  });
});

test('opens an agent\'s configuration in a dialog and closes it again', async () => {
  stubRequests(vi.fn(() => {
    const response = { scopes: [] };
    return Promise.resolve(response);
  }));

  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', { rules: [rule(`${PROJECT}/CLAUDE.md`)] }),
  ];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      setups={setups}
    />,
  );

  await expand(/Claude Code/u);
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

  const noSettingsFileText = await screen.findByText(/no settings file of its own/u);
  expect(noSettingsFileText).toBeDefined();

  await userEvent.keyboard('{Escape}');

  await waitFor(() => {
    const secondNoSettingsFileText = screen.queryByText(/no settings file of its own/u);
    expect(secondNoSettingsFileText).toBeNull();
  });
});

test('shuts a card that is already open instead of leaving it stuck', async () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('codex', { rules: [rule(`${PROJECT}/AGENTS.md`, 4)] }),
  ];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      setups={setups}
    />,
  );

  await expand(/Codex CLI/u);

  const agentsMdText = screen.getByText('AGENTS.md');
  expect(agentsMdText).toBeDefined();

  await userEvent.click(screen.getByRole('button', {
    name: /Codex CLI/u,
    expanded: true,
  }));

  await waitFor(() => {
    const secondAgentsMdText = screen.queryByText('AGENTS.md');
    expect(secondAgentsMdText).toBeNull();
  });
});

test('shows one card per Claude profile, each with its own findings', () => {
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const findings: ComponentProps<typeof AgentSetupPanel>['findings'] = [{
    agent: 'claude',
    profile: 'Personal',
    kind: 'hook',
    problem: 'hookMissing',
    detail: '/gone.sh',
  }];
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', { rules: [rule(`${PROJECT}/CLAUDE.md`)] }),
    setup('claude', {
      profile: 'Personal',
      rules: [rule('/home/.claude-personal/CLAUDE.md')],
    }),
  ];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      findings={findings}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      setups={setups}
    />,
  );

  const claudeCodeText = screen.getByText('Claude Code');
  expect(claudeCodeText).toBeDefined();
  const claudeCodePersonalText = screen.getByText('Claude Code Personal');
  expect(claudeCodePersonalText).toBeDefined();
  const hookText = screen.getByText('Hook script is missing or not executable');
  const card = hookText.closest('[data-agent]');
  expect(card?.textContent).toContain('Claude Code Personal');
  const problemTexts = screen.getAllByText('1 problem');
  expect(problemTexts).toHaveLength(1);
});

test('opens a profile card\'s own plugins, not the default root\'s', async () => {
  stubRequests(vi.fn(() => {
    const response = { costs: [] };
    return Promise.resolve(response);
  }));

  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: true,
    trusted: true,
    onboarded: true,
  };
  const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
    setup('claude', {
      plugins: [{
        id: 'default@official',
        marketplace: 'official',
        scope: 'user',
        enabled: true,
        version: '1.0.0',
        knownMarketplace: true,
      }],
    }),
    setup('claude', {
      profile: 'Personal',
      plugins: [{
        id: 'personal@own',
        marketplace: 'own',
        scope: 'user',
        enabled: false,
        version: '2.0.0',
        knownMarketplace: true,
      }],
    }),
  ];

  render(
    <AgentSetupPanel
      projectSelected
      status="ready"
      trust={trust}
      projectPath={PROJECT}
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={noRetry}
      setups={setups}
    />,
  );

  await expand(/Claude Code Personal/u);
  await userEvent.click(screen.getByRole('button', { name: 'Plugins' }));

  const personalSwitch = await screen.findByRole('switch', { name: 'personal' });
  expect(personalSwitch).toBeDefined();
  const defaultSwitch = screen.queryByRole('switch', { name: 'default' });
  expect(defaultSwitch).toBeNull();
});

const TRUST = [
  {
    known: true,
    trusted: false,
    warned: true,
  },
  {
    known: true,
    trusted: true,
    warned: false,
  },
  {
    known: false,
    trusted: false,
    warned: false,
  },
];

test.each(TRUST)(
  'speaks of trust only where it was refused (known: $known, trusted: $trusted)',
  ({
    known,
    trusted,
    warned,
  }) => {
    const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
      known,
      trusted,
      onboarded: true,
    };
    const setups: ComponentProps<typeof AgentSetupPanel>['setups'] = [
      setup('claude', { rules: [rule(`${PROJECT}/CLAUDE.md`, 3)] }),
    ];

    render(
      <AgentSetupPanel
        projectSelected
        status="ready"
        trust={trust}
        projectPath={PROJECT}
        findings={[]}
        nowMs={0}
        onPluginToggle={noToggle}
        onRetry={noRetry}
        setups={setups}
      />,
    );

    expect(screen.queryByText('Claude Code does not trust this project yet') != null).toBe(warned);
  },
);

test('says what failed and tries again when the setup could not be read', async () => {
  const onRetry = vi.fn();
  const trust: ComponentProps<typeof AgentSetupPanel>['trust'] = {
    known: false,
    trusted: false,
    onboarded: false,
  };

  render(
    <AgentSetupPanel
      projectSelected={false}
      status="error"
      error="EACCES: permission denied"
      trust={trust}
      projectPath=""
      findings={[]}
      nowMs={0}
      onPluginToggle={noToggle}
      onRetry={onRetry}
      setups={[]}
    />,
  );

  const empty = screen.queryByText('No agents set up yet');
  expect(empty).toBeNull();
  const title = screen.getByText('Couldn\'t read the agent setup');
  expect(title).toBeDefined();
  const reason = screen.getByText('EACCES: permission denied');
  expect(reason).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(onRetry).toHaveBeenCalledOnce();
});
