import { expect, test } from 'vitest';

import {
  agentBadgeLabel,
  agentOption,
  agentOptions,
  isAgentId,
  usesClaudeStore,
} from './agents';

test('defines the supported agents in display order', () => {
  expect(agentOptions.map((agent) => {
    return agent.id;
  })).toEqual(['claude', 'codex', 'copilot', 'cursor', 'antigravity', 'codebuddy', 'pi', 'ompi']);
  expect(agentOption('claude')).toMatchObject({
    artifact: 'file',
    canRename: true,
    supportsSidechains: true,
  });
  expect(agentOption('cursor').supportsSidechains).toBeUndefined();
  expect(isAgentId('pi')).toBe(true);
  expect(isAgentId('unknown')).toBe(false);
  expect(() => {
    agentOption('unknown');
  }).toThrow('Unknown agent: unknown');
});

test('files CodeBuddy history the way Claude Code does', () => {
  expect(usesClaudeStore('claude')).toBe(true);
  expect(usesClaudeStore('codebuddy')).toBe(true);
  expect(usesClaudeStore('codex')).toBe(false);
});

test('adds a profile qualifier to the badge only when one is set', () => {
  expect(agentBadgeLabel('claude')).toBe('Claude Code');
  expect(agentBadgeLabel('claude', 'Personal')).toBe('Claude Code Personal');
});
