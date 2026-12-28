import { expect, test } from 'vitest';

import {
  agentIsConfigured,
  findingsFor,
  modelSummaryOf,
  setupByKey,
} from './agentSetupUtils';

import type { AgentSetup } from '@services/agents/agentsService';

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

test('counts an agent as set up once it has servers, rules or claude plugins', () => {
  const secondAgentIsConfigured = agentIsConfigured(setup());
  expect(secondAgentIsConfigured).toBe(false);

  const claudeMdAgentIsConfigured = agentIsConfigured(setup({
    rules: [{
      path: '/CLAUDE.md',
      scope: 'project',
      bytes: 4,
      modifiedMs: 0,
    }],
  }));
  expect(claudeMdAgentIsConfigured).toBe(true);

  const reviewOfficialAgentIsConfigured = agentIsConfigured(setup({
    plugins: [{
      id: 'review@official',
      marketplace: 'official',
      scope: 'user',
      enabled: true,
      version: '1.0.0',
      knownMarketplace: true,
    }],
  }));
  expect(reviewOfficialAgentIsConfigured).toBe(true);
});

test('reads the model and credentials a claude setup records', () => {
  const modelSummary = modelSummaryOf({
    format: 'claude',
    model: 'claude-opus-5',
    authMethod: 'oauth',
  });

  expect(modelSummary).toEqual({
    model: 'claude-opus-5',
    authMethod: 'oauth',
    provider: undefined,
  });
});

test('carries the provider a codex setup adds', () => {
  const modelSummary = modelSummaryOf({
    format: 'codex',
    model: 'gpt-5.4',
    provider: 'openai',
    authMethod: 'api-key',
  });

  expect(modelSummary).toEqual({
    model: 'gpt-5.4',
    authMethod: 'api-key',
    provider: 'openai',
  });
});

test('leaves every field unset for a reader that records neither', () => {
  const modelSummary = modelSummaryOf({ format: 'cursor' });

  expect(modelSummary).toEqual({
    model: undefined,
    authMethod: undefined,
    provider: undefined,
  });
});

test('finds a setup by its key and the findings that name it', () => {
  const personal = setup();
  const work = setup({ profile: 'work' });
  const hookMissing = {
    agent: 'claude' as const,
    profile: 'work',
    kind: 'hook' as const,
    problem: 'hookMissing' as const,
    detail: '',
  };
  const serverMissing = {
    agent: 'codex' as const,
    kind: 'mcp' as const,
    problem: 'serverMissing' as const,
    detail: '',
  };

  const secondSetupByKey = setupByKey([personal, work], 'claude:work');
  expect(secondSetupByKey).toBe(work);
  const thirdSetupByKey = setupByKey([personal, work], null);
  expect(thirdSetupByKey).toBeNull();
  const findings = findingsFor([hookMissing, serverMissing], work);
  expect(findings).toEqual([hookMissing]);
  const secondFindings = findingsFor([hookMissing, serverMissing], personal);
  expect(secondFindings).toEqual([]);
});
