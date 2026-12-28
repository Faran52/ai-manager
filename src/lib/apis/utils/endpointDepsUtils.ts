import { type AgentId, isAgentId } from '@config/agents';

import { hasText } from '@lib/utils/jsonUtils';
import {
  type AgentRoots,
  claudePathsFor,
  resolveAgentPaths,
  runPluginAction,
} from '@services/agents/agentsService';

import type { ListSessionsBody } from '../contracts';

/*
 * What every handler needs before it can answer. Kept apart from the handlers so
 * a resource file imports the contract rather than redeclaring it.
 */
export interface EndpointDeps {
  readonly claudeDir?: string;
  readonly codexDir?: string;
  readonly home?: string;
  readonly pluginAction?: Parameters<typeof runPluginAction>[1];
}

export interface ProfileScoped {
  readonly profile?: string | undefined;
}

export const isAgent = (value: unknown): value is AgentId => {
  return typeof value === 'string' && isAgentId(value);
};

// The config dir behind a profile-scoped request: the one Claude root whose label
// matches. No profile means the default root, which readers already assume.
export const claudeDirFor = (
  body: ProfileScoped,
  deps: EndpointDeps | undefined,
): string | undefined => {
  if (body.profile == null) {
    return undefined;
  }

  const roots = resolveEndpointRoots(deps);

  return claudePathsFor(roots, body.profile)[0];
};

export const profileOf = (body: object): string | undefined => {
  return 'profile' in body && typeof body.profile === 'string' ? body.profile : undefined;
};

// A structured clone keeps a key whose value is undefined, so both spellings of absent are.
export const isAbsent = (body: object, key: string): boolean => {
  return Reflect.get(body, key) === undefined;
};

export const isRuleList = (value: unknown): value is readonly string[] => {
  return Array.isArray(value) && value
    .every((entry) => {
      return typeof entry === 'string';
    });
};

export const hasAgent = (body: object): body is Record<'agent', AgentId> => {
  return 'agent' in body && isAgent(body.agent);
};

// Shared by the sessions list and the project report, which ask for the same pair.
export const isSessionsBody = (body: object): body is ListSessionsBody => {
  return hasAgent(body) && hasText(body, 'projectId');
};

/*
 * `home` overrides every agent root, not only the two named. Without it a test
 * that pins claudeDir still reads the other agents from the real home.
 */
export const resolveEndpointRoots = (deps: EndpointDeps | undefined): AgentRoots => {
  const value = deps?.home == null
    ? { env: process.env }
    : {
        env: process.env,
        home: deps.home,
      };
  const paths = resolveAgentPaths(value);

  if (deps == null) {
    return paths;
  }

  const agentRoots: AgentRoots = {
    ...paths,
    claude: deps.claudeDir != null ? [deps.claudeDir] as const : paths.claude,
    codex: deps.codexDir != null ? [deps.codexDir] as const : paths.codex,
  };
  return agentRoots;
};
