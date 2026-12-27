import {
  describe,
  expect,
  test,
} from 'vitest';

import { findAgentProject, sessionLabel } from './lookupUtils';

import type { ProjectSummary } from '../types';

const project = (id: string, agent: ProjectSummary['agent']): ProjectSummary => {
  const projectSummary: ProjectSummary = {
    agent,
    id,
    name: id,
    sessionCount: 1,
    messageCount: 1,
    lastActivityMs: 0,
  };
  return projectSummary;
};

describe('findAgentProject', () => {
  const projects = [project('alpha', 'claude'), project('beta', 'codex')];

  test('returns the project matching both agent and id', () => {
    const agentProject = findAgentProject(projects, 'alpha', 'claude');
    expect(agentProject).toBe(projects[0]);
    const secondAgentProject = findAgentProject(projects, 'beta', 'codex');
    expect(secondAgentProject).toBe(projects[1]);
  });

  test('returns null when the agent differs for the same id', () => {
    const agentProject = findAgentProject(projects, 'alpha', 'copilot');
    expect(agentProject).toBeNull();
  });

  test('returns null when no project carries the id', () => {
    const agentProject = findAgentProject(projects, 'missing', 'claude');
    expect(agentProject).toBeNull();
  });

  test('tells two profiles of the same project id apart', () => {
    const personal = {
      ...project('alpha', 'claude'),
      profile: 'Personal',
    };
    const both = [...projects, personal];

    const agentProject = findAgentProject(both, 'alpha', 'claude', 'Personal');
    expect(agentProject).toBe(personal);
    const secondAgentProject = findAgentProject(both, 'alpha', 'claude');
    expect(secondAgentProject).toBe(projects[0]);
  });

  test('returns null for an absent project list', () => {
    const agentProject = findAgentProject(undefined, 'alpha', 'claude');
    expect(agentProject).toBeNull();
  });
});

test('sessionLabel names a session by title, then summary, then preview, then id', () => {
  const base = {
    id: 'id',
    title: undefined,
    summary: undefined,
    preview: undefined,
  };

  const fixLoginSessionLabel = sessionLabel({
    ...base,
    title: 'Fix login',
  });
  expect(fixLoginSessionLabel).toBe('Fix login');

  const summarisedSessionLabel = sessionLabel({
    ...base,
    summary: 'summarised',
  });
  expect(summarisedSessionLabel).toBe('summarised');

  const firstWordsSessionLabel = sessionLabel({
    ...base,
    preview: 'first words',
  });
  expect(firstWordsSessionLabel).toBe('first words');

  const secondSessionLabel = sessionLabel(base);
  expect(secondSessionLabel).toBe('id');
});
