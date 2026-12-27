import { type AgentId, managedAgents } from '@config/agents';

import { hasText } from '@lib/utils/jsonUtils';
import {
  pathsFor,
  type PluginActionName,
  type PluginActionRequest,
  readAgentSetup,
  readClaudePlugins,
  readProjectTrust,
  runPluginAction,
  type SetupScope,
  validateAgentSetup,
} from '@services/agents/agentsService';

import {
  jsonError,
  jsonOk,
  readJsonObject,
  withJsonErrors,
} from '../apiHandler';
import { BAD_GATEWAY, BAD_REQUEST } from '../constants';

import {
  claudeDirFor,
  type EndpointDeps,
  profileOf,
  type ProfileScoped,
  resolveEndpointRoots,
} from './endpointDepsUtils';

import type { AgentSetupBody } from '../contracts';

// The request plus the profile it names, resolved to a config dir by the handler.
type PluginActionInput = PluginActionRequest & ProfileScoped;

// Trust is a fact about one project, so the whole-machine read reports none.
const UNSCOPED_TRUST = {
  known: false,
  trusted: false,
  onboarded: false,
};

// An empty path is the whole machine.
const isAgentSetupBody = (body: object): body is AgentSetupBody => {
  return 'projectPath' in body && typeof body.projectPath === 'string';
};

const isPluginActionName = (value: unknown): value is PluginActionName => {
  return value === 'install' || value === 'enable' || value === 'disable';
};

const isSetupScope = (value: unknown): value is SetupScope => {
  return value === 'user' || value === 'project';
};

const parsePluginActionBody = (body: object): PluginActionInput | undefined => {
  if (!('action' in body) || !isPluginActionName(body.action)) {
    return undefined;
  }

  if (!('scope' in body) || !isSetupScope(body.scope) || !hasText(body, 'projectPath')) {
    return undefined;
  }

  if (!hasText(body, 'plugin') || /\s/u.test(body.plugin)) {
    return undefined;
  }

  const input: PluginActionInput = {
    action: body.action,
    plugin: body.plugin,
    scope: body.scope,
    projectPath: body.projectPath,
    profile: profileOf(body),
  };

  return input;
};

export const handleAgentSetup = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);

    if (body == null || !isAgentSetupBody(body)) {
      return jsonError(BAD_REQUEST, 'A non-empty projectPath is required.');
    }

    /*
     * One Claude card per config dir: each keeps its own rules, MCP servers and
     * settings. Plugins, usage and trust stay facts about the default root.
     */
    const roots = resolveEndpointRoots(deps);

    const defaultDir = [undefined];

    const perDir = (agent: AgentId): readonly (string | undefined)[] => {
      return agent === 'claude' ? pathsFor(roots, agent) : defaultDir;
    };

    const scoped = body.projectPath.length > 0;
    const setupReads = managedAgents.flatMap((agent) => {
      return perDir(agent)
        .map((claudeDir) => {
          return readAgentSetup(agent, body.projectPath, deps?.home, claudeDir);
        });
    });
    const findingReads = managedAgents.flatMap((agent) => {
      return perDir(agent)
        .map((claudeDir) => {
          return validateAgentSetup(agent, body.projectPath, deps?.home, claudeDir);
        });
    });
    const [
      setups,
      findings,
      plugins,
      trust,
    ] = await Promise.all([
      Promise.all(setupReads),
      Promise.all(findingReads),
      readClaudePlugins(body.projectPath, deps?.home),
      scoped ? readProjectTrust(body.projectPath, deps?.home) : UNSCOPED_TRUST,
    ]);

    return jsonOk({
      setups,
      findings: findings.flat(),
      plugins,
      trust,
    });
  });
};

export const handlePluginAction = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);
    const target = body == null ? undefined : parsePluginActionBody(body);

    if (target == null) {
      return jsonError(BAD_REQUEST, 'A valid plugin action is required.');
    }

    const result = await runPluginAction({
      ...target,
      home: deps?.home,
      claudeDir: claudeDirFor(target, deps),
    }, deps?.pluginAction);

    if (!result.ok) {
      const reason = result.output.length > 0 ? result.output : 'The Claude CLI rejected the plugin action.';

      return jsonError(BAD_GATEWAY, reason);
    }

    return jsonOk({ ok: true });
  });
};
