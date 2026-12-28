import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { type ModelAuthState, readModelAuth } from './modelAuthUtils';
import { type InstalledPlugin, readClaudePlugins } from './pluginsUtils';
import { CLAUDE_HOME_NAME, rootProfileLabel } from './rootsUtils';
import {
  defaultClaudeDir,
  jsonMcpNames,
  type McpLocation,
  type SetupLocation,
  type SetupScope,
  SPECS,
  tomlMcpNames,
} from './setupSpecUtils';

import type { AgentId, ManagedAgentId } from '@config/agents';

export interface McpServerSummary {
  readonly name: string;
  readonly scope: SetupScope;
  readonly source: string;
  readonly command: string | undefined;
}

export interface RulesFileSummary {
  readonly path: string;
  readonly scope: SetupScope;
  readonly bytes: number;
  readonly modifiedMs: number;
}

export interface AgentSetup {
  readonly agent: AgentId;
  // Which Claude config dir this came from (".claude-personal" reads
  // "Personal"); undefined for the default root and for every other agent.
  readonly profile?: string | undefined;
  readonly mcpServers: readonly McpServerSummary[];
  readonly rules: readonly RulesFileSummary[];
  readonly modelAuth: ModelAuthState;
  // Claude only: the plugins installed in this profile's config dir.
  readonly plugins?: readonly InstalledPlugin[] | undefined;
}

// A rules location may be one file or a directory of them, as Cursor keeps `.cursor/rules`.
const rulesPresent = async (
  location: SetupLocation,
  home: string,
  projectPath: string,
  claudeDir: string,
): Promise<readonly RulesFileSummary[]> => {
  const path = location.path(home, projectPath, claudeDir);

  try {
    const facts = await stat(path);

    if (facts.isFile()) {
      const rulesFileSummaries: readonly RulesFileSummary[] = [{
        path,
        scope: location.scope,
        bytes: facts.size,
        modifiedMs: facts.mtimeMs,
      }];
      return rulesFileSummaries;
    }

    if (!facts.isDirectory()) {
      return [];
    }

    const names = await readdir(path);

    names
      .sort((left, right) => {
        return left.localeCompare(right);
      });

    return await Promise.all(names
      .map(async (name) => {
        const child = join(path, name);

        const childFacts = await stat(child);

        const entry = {
          path: child,
          scope: location.scope,
          bytes: childFacts.size,
          modifiedMs: childFacts.mtimeMs,
        };
        return entry;
      }));
  }
  catch {
    return [];
  }
};

const serversAt = async (
  location: McpLocation,
  home: string,
  projectPath: string,
  claudeDir: string,
): Promise<readonly McpServerSummary[]> => {
  const path = location.path(home, projectPath, claudeDir);
  const { read } = location;
  const names = read == null ? await tomlMcpNames(path) : await jsonMcpNames(path, read, projectPath);

  return names
    .map((name) => {
      const entry = {
        name,
        scope: location.scope,
        source: path,
        command: undefined,
      };
      return entry;
    });
};

// No project open means no project half: every location already declares its scope.
const inScope = <T extends SetupLocation>(
  locations: readonly T[],
  projectPath: string,
): readonly T[] => {
  if (projectPath.length > 0) {
    return locations;
  }

  return locations
    .filter((location) => {
      return location.scope === 'user';
    });
};

// Only files named in SPECS are opened; credential stores beside them are never read.
export const readAgentMcp = async (
  agent: ManagedAgentId,
  projectPath: string,
  home = homedir(),
  claudeDir = defaultClaudeDir(home),
): Promise<readonly McpServerSummary[]> => {
  const servers = await Promise.all(inScope(SPECS[agent].mcp, projectPath)
    .map((location) => {
      return serversAt(location, home, projectPath, claudeDir);
    }));

  return servers.flat();
};

export const readAgentRules = async (
  agent: ManagedAgentId,
  projectPath: string,
  home = homedir(),
  claudeDir = defaultClaudeDir(home),
): Promise<readonly RulesFileSummary[]> => {
  const files = await Promise.all(inScope(SPECS[agent].rules, projectPath)
    .map((location) => {
      return rulesPresent(location, home, projectPath, claudeDir);
    }));

  return files.flat();
};

// `claudeDir` only matters for Claude; every other agent ignores it.
export const readAgentSetup = async (
  agent: ManagedAgentId,
  projectPath: string,
  home = homedir(),
  claudeDir = defaultClaudeDir(home),
): Promise<AgentSetup> => {
  const claude = agent === 'claude';
  const [
    mcpServers,
    rules,
    modelAuth,
    plugins,
  ] = await Promise.all([
    readAgentMcp(agent, projectPath, home, claudeDir),
    readAgentRules(agent, projectPath, home, claudeDir),
    readModelAuth(agent, home, claudeDir),
    claude ? readClaudePlugins(projectPath, home, claudeDir) : undefined,
  ]);

  const agentSetup: AgentSetup = {
    agent,
    profile: claude ? rootProfileLabel(claudeDir, CLAUDE_HOME_NAME) : undefined,
    mcpServers,
    rules,
    modelAuth,
    plugins,
  };
  return agentSetup;
};
