import { readFile } from 'node:fs/promises';

import { type AgentId, agentOptions } from '@config/agents';

import { containedIn } from '@utils/pathUtils';

import {
  listAntigravityProjects,
  listAntigravitySessions,
  loadAntigravityEntries,
} from '../history/utils/antigravityUtils';
import { listProjects, listSessions } from '../history/utils/claudeUtils';
import {
  listCodexProjects,
  listCodexSessions,
  parseCodexHistory,
} from '../history/utils/codexUtils';
import {
  listCopilotProjects,
  listCopilotSessions,
  loadCopilotEntries,
} from '../history/utils/copilotUtils';
import {
  listCursorProjects,
  listCursorSessions,
  loadCursorEntries,
} from '../history/utils/cursorStoreUtils';
import {
  listPiProjects,
  listPiSessions,
  loadPiEntries,
} from '../history/utils/piUtils';
import { withRepoRoots } from '../history/utils/worktreeUtils';
import { parseHistoryLine } from '../session/utils/parserUtils';

import { compareProjects } from './utils/orderUtils';
import {
  type AgentPathMap,
  CLAUDE_HOME_NAME,
  CODEX_HOME_NAME,
  rootProfileLabel,
} from './utils/rootsUtils';

import type {
  HistoryEntry,
  ProjectSummary,
  SessionSummary,
} from '../history/types';

export type AgentRoots = AgentPathMap;

interface AgentRoutes {
  readonly projects: (
    agent: AgentId,
    paths: readonly string[],
  ) => Promise<readonly ProjectSummary[]>;
  readonly sessions: (
    agent: AgentId,
    paths: readonly string[],
    projectId?: string,
  ) => Promise<readonly SessionSummary[]>;
  readonly entries: (
    filePath: string,
    allowedRoots: readonly string[],
  ) => Promise<readonly HistoryEntry[] | undefined>;
}

export type {
  PluginActionName,
  PluginActionRequest,
} from './utils/pluginActionsUtils';
export { runPluginAction } from './utils/pluginActionsUtils';
export type { InstalledPlugin } from './utils/pluginsUtils';
export { readClaudePlugins } from './utils/pluginsUtils';
export type {
  AgentPathMap,
  RootResolutionOptions,
} from './utils/rootsUtils';
export { resolveAgentPaths } from './utils/rootsUtils';
export type { SetupScope } from './utils/setupSpecUtils';
export type { AgentSetup } from './utils/setupUtils';
export { readAgentSetup } from './utils/setupUtils';
export type {
  ModelCost,
  ProjectTrust,
} from './utils/usageUtils';
export {
  readModelCosts,
  readProjectTrust,
} from './utils/usageUtils';
export type { SetupFinding, SetupProblem } from './utils/validationUtils';
export { validateAgentSetup } from './utils/validationUtils';

export const pathsFor = (roots: AgentRoots, agent: AgentId): readonly string[] => {
  return roots[agent];
};

const PROFILE_HOME_NAME: Partial<Record<AgentId, string>> = {
  claude: CLAUDE_HOME_NAME,
  codex: CODEX_HOME_NAME,
};

// One Claude profile's own root, since its siblings share every project id.
export const claudePathsFor = (
  roots: AgentRoots,
  profile: string | undefined,
): readonly string[] => {
  return pathsFor(roots, 'claude')
    .filter((root) => {
      return rootProfileLabel(root, CLAUDE_HOME_NAME) === profile;
    });
};

const PROJECT_ID_PATTERN = /^[^/\\]+$/u;

const withProjectAgent = (agent: AgentId, project: ProjectSummary, profile?: string): ProjectSummary => {
  const projectSummary: ProjectSummary = {
    ...project,
    agent,
    profile,
  };
  return projectSummary;
};

const withSessionAgent = (agent: AgentId, session: SessionSummary, profile?: string): SessionSummary => {
  const sessionSummary: SessionSummary = {
    ...session,
    agent,
    profile,
  };
  return sessionSummary;
};

// Claude and Codex keep one root per profile, so a root's listings are tagged with
// its profile label before the merge. Every other format has one root and none.
const perRootWithProfile = async <T>(
  agent: AgentId,
  paths: readonly string[],
  list: (path: string) => Promise<readonly T[]>,
  tag: (agent: AgentId, item: T, profile?: string) => T,
): Promise<readonly T[]> => {
  const homeName = PROFILE_HOME_NAME[agent] ?? '';
  const perPath = await Promise.all(paths
    .map(async (path) => {
      const profile = rootProfileLabel(path, homeName);

      const outcome = (await list(path));
      return outcome
        .map((item) => {
          return tag(agent, item, profile);
        });
    }));

  return perPath.flat();
};

const sessionsUnder = (
  list: (path: string, id: string) => Promise<readonly SessionSummary[]>,
  ids: readonly string[],
) => {
  return async (path: string): Promise<readonly SessionSummary[]> => {
    const results = (await Promise.all(ids
      .map((id) => {
        return list(path, id);
      })));
    return results.flat();
  };
};

const claudeRoutes: AgentRoutes = {
  projects: (agent, paths) => {
    return perRootWithProfile(agent, paths, listProjects, withProjectAgent);
  },
  sessions: async (agent, paths, projectId) => {
    if (projectId != null && !PROJECT_ID_PATTERN.test(projectId)) {
      return [];
    }

    const projects = projectId == null ? await claudeRoutes.projects(agent, paths) : [];
    const allIds = projectId == null
      ? projects
          .map((project) => {
            return project.id;
          })
      : [projectId];

    const list = sessionsUnder(listSessions, allIds);
    return perRootWithProfile(agent, paths, list, withSessionAgent);
  },
  entries: async (filePath, allowedRoots) => {
    const allowedRootsIn = await containedIn(allowedRoots, filePath);

    if (!allowedRootsIn) {
      return undefined;
    }

    try {
      const file = (await readFile(filePath, 'utf8'));
      return file
        .split('\n')
        .flatMap((line) => {
          const entry = parseHistoryLine(line);

          const pair = entry == null ? [] : [entry];
          return pair;
        });
    }
    catch {
      return undefined;
    }
  },
};

const codexRoutes: AgentRoutes = {
  projects: (agent, paths) => {
    return perRootWithProfile(agent, paths, listCodexProjects, withProjectAgent);
  },
  sessions: async (agent, paths, projectId) => {
    const projects = projectId == null ? await codexRoutes.projects(agent, paths) : [];
    const ids = projectId == null
      ? projects
          .map((project) => {
            return project.id;
          })
      : [projectId];

    const list = sessionsUnder(listCodexSessions, ids);
    return perRootWithProfile(agent, paths, list, withSessionAgent);
  },
  entries: async (filePath, allowedRoots) => {
    const allowedRootsIn = await containedIn(allowedRoots, filePath);

    if (!allowedRootsIn) {
      return undefined;
    }

    try {
      const file = await readFile(filePath, 'utf8');
      return parseCodexHistory(file).entries;
    }
    catch {
      return undefined;
    }
  },
};

const antigravityEntries = async (
  filePath: string,
  allowedRoots: readonly string[],
): Promise<readonly HistoryEntry[] | undefined> => {
  const allowedRootsIn = await containedIn(allowedRoots, filePath);

  if (!allowedRootsIn) {
    return undefined;
  }

  return loadAntigravityEntries(filePath);
};

const copilotEntries = async (
  filePath: string,
  allowedRoots: readonly string[],
): Promise<readonly HistoryEntry[] | undefined> => {
  const allowedRootsIn = await containedIn(allowedRoots, filePath);

  if (!allowedRootsIn) {
    return undefined;
  }

  return loadCopilotEntries(filePath);
};

const piEntries = async (
  filePath: string,
  allowedRoots: readonly string[],
): Promise<readonly HistoryEntry[] | undefined> => {
  const allowedRootsIn = await containedIn(allowedRoots, filePath);

  if (!allowedRootsIn) {
    return undefined;
  }

  return loadPiEntries(filePath);
};

const piRoutes: AgentRoutes = {
  projects: listPiProjects,
  sessions: listPiSessions,
  entries: piEntries,
};

const ROUTES: Record<AgentId, AgentRoutes> = {
  antigravity: {
    projects: listAntigravityProjects,
    sessions: listAntigravitySessions,
    entries: antigravityEntries,
  },
  claude: claudeRoutes,
  codebuddy: claudeRoutes,
  codex: codexRoutes,
  copilot: {
    projects: listCopilotProjects,
    sessions: listCopilotSessions,
    entries: copilotEntries,
  },
  cursor: {
    projects: (_agent, paths) => {
      return listCursorProjects(paths);
    },
    sessions: (_agent, paths, projectId) => {
      return listCursorSessions(paths, projectId);
    },
    entries: loadCursorEntries,
  },
  ompi: piRoutes,
  pi: piRoutes,
};

export const listAgentProjects = async (roots: AgentRoots): Promise<readonly ProjectSummary[]> => {
  const projects = await Promise.all(agentOptions.map(async (option) => {
    return ROUTES[option.id].projects(option.id, roots[option.id]);
  }));

  // Worktrees are resolved once over the merged list rather than in each of the
  // readers, which all report a folder without knowing what owns it.
  const tagged = await withRepoRoots(projects.flat());

  const projectSummaries: readonly ProjectSummary[] = [...tagged].sort(compareProjects);
  return projectSummaries;
};

/*
 * The newest sessions across every project on the machine. Capped because this
 * answers "what has been happening lately", drawn as one square per session.
 */
export const listNewestSessions = async (
  roots: AgentRoots,
  limit: number,
): Promise<readonly SessionSummary[]> => {
  const projects = await listAgentProjects(roots);
  const found = await Promise.all(projects
    .map(async (project) => {
      return ROUTES[project.agent].sessions(project.agent, roots[project.agent], project.id);
    }));

  const newestFirst = found
    .flat()
    .sort((left, right) => {
      return right.lastTimestampMs - left.lastTimestampMs;
    });

  return newestFirst.slice(0, limit);
};

export const listSessionsUnder = (
  agent: AgentId,
  paths: readonly string[],
  projectId: string,
): Promise<readonly SessionSummary[]> => {
  return ROUTES[agent].sessions(agent, paths, projectId);
};

export const listAgentSessions = async (
  roots: AgentRoots,
  agent: AgentId,
  projectId?: string,
): Promise<readonly SessionSummary[]> => {
  return ROUTES[agent].sessions(agent, roots[agent], projectId);
};

export const loadAgentEntries = async (
  filePath: string,
  agent: AgentId,
  allowedRoots: readonly string[],
): Promise<readonly HistoryEntry[] | undefined> => {
  return ROUTES[agent].entries(filePath, allowedRoots);
};
