import {
  describe,
  expect,
  test,
} from 'vitest';

import { compareProjects } from './orderUtils';

import type { AgentId } from '@config/agents';
import type { ProjectSummary } from '../../history/types';

const project = (
  agent: AgentId,
  name: string,
  lastActivityMs: number,
): ProjectSummary => {
  const projectSummary: ProjectSummary = {
    agent,
    id: `${agent}:${name}`,
    name,
    sessionCount: 1,
    messageCount: 1,
    lastActivityMs,
  };
  return projectSummary;
};

describe('compareProjects', () => {
  test('puts the most recent project first', () => {
    const older = project('claude', 'alpha', 1_000);
    const newer = project('codex', 'beta', 2_000);

    const sorted = [older, newer].sort(compareProjects);
    expect(sorted).toEqual([newer, older]);
  });

  test('falls back to name when activity ties', () => {
    const beta = project('claude', 'beta', 1_000);
    const alpha = project('claude', 'alpha', 1_000);

    const sorted = [beta, alpha].sort(compareProjects);
    expect(sorted).toEqual([alpha, beta]);
  });

  test('falls back to agent for one folder opened in two agents', () => {
    const cursor = project('cursor', 'ai-manager', 1_000);
    const claude = project('claude', 'ai-manager', 1_000);

    const sorted = [cursor, claude].sort(compareProjects);
    expect(sorted).toEqual([claude, cursor]);
  });

  test('is stable for a project compared with itself', () => {
    const only = project('claude', 'alpha', 1_000);

    const secondCompareProjects = compareProjects(only, only);
    expect(secondCompareProjects).toBe(0);
  });
});
