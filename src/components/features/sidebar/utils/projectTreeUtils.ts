import { sumBy } from 'es-toolkit';

import { type DateFilter, withinDateFilter } from './dateFilterUtils';

import type { AgentId } from '@config/agents';
import type { ProjectSummary } from '@services/history/historyService';

export interface TreeAgentBranch {
  readonly agent: AgentId;
  readonly projectId: string;
  readonly sessionCount: number;
  readonly lastActivityMs: number;
  readonly source: ProjectSummary;
  // The folder name, when this branch is a worktree rather than the main tree.
  readonly worktree?: string | undefined;
}

export interface TreeProjectGroup {
  readonly key: string;
  readonly name: string;
  readonly actualPath: string | undefined;
  readonly agentCount: number;
  // How many stores hold this folder, the ones a filter hides included.
  readonly storedCount: number;
  readonly sessionCount: number;
  readonly lastActivityMs: number;
  readonly agents: readonly [TreeAgentBranch, ...TreeAgentBranch[]];
  readonly matchesFilter: boolean;
}

export interface BuildProjectTreeOptions {
  readonly agentFilter: readonly AgentId[];
  readonly textFilter: string;
  // The funnel's date window and reading direction, both defaulted so callers
  // that do not offer them (and their tests) need no change.
  readonly dateFilter?: DateFilter | undefined;
  readonly order?: 'newest' | 'oldest' | undefined;
  readonly nowMs?: number | undefined;
}

type Members = [ProjectSummary, ...ProjectSummary[]];

/*
 * The on-disk path is what makes one folder in three agents one project: a name
 * alone merges unrelated ones. A worktree keys on its repo, so a branch joins.
 */
const groupKeyOf = (project: ProjectSummary): string => {
  return project.repoPath ?? project.actualPath ?? `name:${project.name}`;
};

export const countProjects = (projects: readonly ProjectSummary[]): number => {
  return Map.groupBy(projects, groupKeyOf).size;
};

const membersByKey = (projects: readonly ProjectSummary[]): ReadonlyMap<string, Members> => {
  const grouped = new Map<string, Members>();

  for (const project of projects) {
    const key = groupKeyOf(project);
    const members = grouped.get(key);

    if (members == null) {
      grouped.set(key, [project]);
    }
    else {
      members.push(project);
    }
  }

  return grouped;
};

const baseNameOf = (path: string): string => {
  const segments = path
    .split('/')
    .filter((segment) => {
      return segment.length > 0;
    });

  return segments.at(-1) ?? path;
};

const branchOf = (project: ProjectSummary): TreeAgentBranch => {
  const branch: TreeAgentBranch = {
    agent: project.agent,
    projectId: project.id,
    sessionCount: project.sessionCount,
    lastActivityMs: project.lastActivityMs,
    source: project,
    worktree: project.repoPath == null || project.actualPath == null
      ? undefined
      : baseNameOf(project.actualPath),
  };
  return branch;
};

const countStored = (projects: readonly ProjectSummary[], key: string): number => {
  return projects
    .filter((project) => {
      return groupKeyOf(project) === key;
    }).length;
};

export const buildProjectTree = (
  projects: readonly ProjectSummary[],
  options: BuildProjectTreeOptions,
): readonly TreeProjectGroup[] => {
  const needle = options.textFilter
    .trim()
    .toLowerCase();
  const dateFilter = options.dateFilter ?? 'all';
  const nowMs = options.nowMs ?? Date.now();

  const grouped = membersByKey(projects
    .filter((project) => {
      return (options.agentFilter.length === 0 || options.agentFilter.includes(project.agent))
        && withinDateFilter(project.lastActivityMs, dateFilter, nowMs);
    }));

  const groups: TreeProjectGroup[] = [];

  for (const [key, members] of grouped) {
    const [first, ...rest] = members;
    const branches: [TreeAgentBranch, ...TreeAgentBranch[]] = [branchOf(first), ...rest.map(branchOf)];
    const groupSessions = sumBy(members, (project) => {
      return project.sessionCount;
    });
    const activity = members
      .map((project) => {
        return project.lastActivityMs;
      });
    const groupLastActivityMs = Math.max(0, ...activity);

    branches
      .sort((left, right) => {
        return right.lastActivityMs - left.lastActivityMs;
      });

    const repoPath = members
      .find((project) => {
        return project.repoPath != null;
      })?.repoPath;
    const groupPath = repoPath ?? first.actualPath;
    const groupName = repoPath == null ? first.name : baseNameOf(repoPath);
    const haystack = `${groupName} ${groupPath ?? ''} ${branches
      .map((branch) => {
        return `${branch.agent} ${branch.worktree ?? ''}`;
      })
      .join(' ')}`.toLowerCase();

    groups.push({
      key,
      name: groupName,
      actualPath: groupPath,
      agentCount: branches.length,
      storedCount: countStored(projects, key),
      sessionCount: groupSessions,
      lastActivityMs: groupLastActivityMs,
      agents: branches,
      matchesFilter: needle.length === 0 || haystack.includes(needle),
    });
  }

  groups
    .sort((left, right) => {
      return options.order === 'oldest'
        ? left.lastActivityMs - right.lastActivityMs
        : right.lastActivityMs - left.lastActivityMs;
    });

  return groups;
};
