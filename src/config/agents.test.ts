import { expect, test } from 'vitest';

import {
  agentBadgeLabel,
  agentOption,
  agentOptions,
  isAgentId,
  usesClaudeStore,
} from './agents';

test('defines the supported agents in display order', () => {
  const mapped = agentOptions.map((agent) => {
    return agent.id;
  });

  expect(mapped).toEqual([
    'claude',
    'codex',
    'copilot',
    'cursor',
    'antigravity',
    'codebuddy',
    'pi',
    'ompi',
  ]);

  const claudeAgentOption = agentOption('claude');

  expect(claudeAgentOption).toMatchObject({
    artifact: 'file',
    canRename: true,
    supportsSidechains: true,
  });

  expect(agentOption('cursor').supportsSidechains).toBeUndefined();
  const agentId = isAgentId('pi');
  expect(agentId).toBe(true);
  const unknownAgentId = isAgentId('unknown');
  expect(unknownAgentId).toBe(false);

  expect(() => {
    agentOption('unknown');
  }).toThrow('Unknown agent: unknown');
});

test('files CodeBuddy history the way Claude Code does', () => {
  const claudeUsesClaudeStore = usesClaudeStore('claude');
  expect(claudeUsesClaudeStore).toBe(true);
  const codebuddyUsesClaudeStore = usesClaudeStore('codebuddy');
  expect(codebuddyUsesClaudeStore).toBe(true);
  const codexUsesClaudeStore = usesClaudeStore('codex');
  expect(codexUsesClaudeStore).toBe(false);
});

test('adds a profile qualifier to the badge only when one is set', () => {
  const claudeAgentBadgeLabel = agentBadgeLabel('claude');
  expect(claudeAgentBadgeLabel).toBe('Claude Code');
  const secondAgentBadgeLabel = agentBadgeLabel('claude', 'Personal');
  expect(secondAgentBadgeLabel).toBe('Claude Code Personal');
});
