import {
  readdir,
  readFile,
  stat,
} from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import {
  isJsonObject,
  type JsonObject,
  type JsonValue,
  parseJsonContainer,
} from '@utils/jsonUtils';

import { type ModelAuthState, readModelAuth } from './modelAuthUtils';
import { type InstalledPlugin, readClaudePlugins } from './pluginsUtils';
import { CLAUDE_HOME_NAME, rootProfileLabel } from './rootsUtils';

import type { AgentId, ManagedAgentId } from '@config/agents';

export type SetupScope = 'user' | 'project';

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

interface SetupLocation {
  readonly scope: SetupScope;
  readonly path: (home: string, projectPath: string, claudeDir: string) => string;
}

interface McpLocation extends SetupLocation {
  readonly read?: ((parsed: JsonValue, projectPath: string) => readonly string[])
    | undefined;
}

interface AgentSetupSpec {
  readonly mcp: readonly McpLocation[];
  readonly rules: readonly SetupLocation[];
}

const asObject = (value: JsonValue | undefined): JsonObject | undefined => {
  return isJsonObject(value) ? value : undefined;
};

const namesUnder = (parsed: JsonValue, key: string): readonly string[] => {
  return Object.keys(asObject(asObject(parsed)?.[key]) ?? {});
};

const topLevel = (key: string) => {
  return (parsed: JsonValue): readonly string[] => {
    return namesUnder(parsed, key);
  };
};

// Claude keeps each project's servers under its absolute path in a single user-level file.
const claudeProjectScoped = (parsed: JsonValue, projectPath: string): readonly string[] => {
  const entry = asObject(asObject(asObject(parsed)?.projects)?.[projectPath]);

  return Object.keys(asObject(entry?.mcpServers) ?? {});
};

const jsonMcpNames = async (
  file: string,
  read: NonNullable<McpLocation['read']>,
  projectPath: string,
): Promise<readonly string[]> => {
  try {
    const text = await readFile(file, 'utf8');
    const jsonContainer = parseJsonContainer(text);
    return read(jsonContainer, projectPath);
  }
  catch {
    return [];
  }
};

const TOML_HEADER = '[mcp_servers.';

// Only the first segment names a server; read per line so the match cannot backtrack.
const tomlHeaderName = (line: string): string | undefined => {
  const trimmed = line.trimStart();

  if (!trimmed.startsWith(TOML_HEADER)) {
    return undefined;
  }

  const rest = trimmed.slice(TOML_HEADER.length);

  if (rest.startsWith('"')) {
    const close = rest.indexOf('"', 1);

    return close > 1 ? rest.slice(1, close) : undefined;
  }

  const end = rest.search(/[.\]]/u);

  return end > 0 ? rest.slice(0, end) : undefined;
};

const tomlMcpNames = async (file: string): Promise<readonly string[]> => {
  try {
    const content = await readFile(file, 'utf8');
    const names = content
      .split('\n')
      .flatMap((line) => {
        const name = tomlHeaderName(line);

        const pair = name == null ? [] : [name];
        return pair;
      });

    const texts: readonly string[] = [...new Set(names)];
    return texts;
  }
  catch {
    return [];
  }
};

// The default root is the one exception that keeps its .claude.json beside the
// dir, in the home itself, rather than inside it.
export const defaultClaudeDir = (home: string): string => {
  return join(home, CLAUDE_HOME_NAME);
};

const claudeUserConfig = (home: string, _project: string, claudeDir: string): string => {
  return claudeDir === defaultClaudeDir(home)
    ? join(home, '.claude.json')
    : join(claudeDir, '.claude.json');
};

const SPECS: Readonly<Record<ManagedAgentId, AgentSetupSpec>> = {
  claude: {
    mcp: [
      {
        scope: 'user',
        path: claudeUserConfig,
        read: topLevel('mcpServers'),
      },
      {
        scope: 'project',
        path: claudeUserConfig,
        read: claudeProjectScoped,
      },
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, '.mcp.json');
        },
        read: topLevel('mcpServers'),
      },
    ],
    rules: [
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, 'CLAUDE.md');
        },
      },
      {
        scope: 'user',
        path: (_home, _project, claudeDir) => {
          return join(claudeDir, 'CLAUDE.md');
        },
      },
    ],
  },
  codex: {
    mcp: [{
      scope: 'user',
      path: (home) => {
        return join(home, '.codex', 'config.toml');
      },
    }],
    rules: [
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, 'AGENTS.md');
        },
      },
      {
        scope: 'user',
        path: (home) => {
          return join(home, '.codex', 'AGENTS.md');
        },
      },
    ],
  },
  copilot: {
    mcp: [{
      scope: 'project',
      path: (_home, project) => {
        return join(project, '.vscode', 'mcp.json');
      },
      read: topLevel('servers'),
    }],
    rules: [{
      scope: 'project',
      path: (_home, project) => {
        return join(project, '.github', 'copilot-instructions.md');
      },
    }],
  },
  cursor: {
    mcp: [
      {
        scope: 'user',
        path: (home) => {
          return join(home, '.cursor', 'mcp.json');
        },
        read: topLevel('mcpServers'),
      },
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, '.cursor', 'mcp.json');
        },
        read: topLevel('mcpServers'),
      },
    ],
    rules: [
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, '.cursor', 'rules');
        },
      },
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, 'AGENTS.md');
        },
      },
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, '.cursorrules');
        },
      },
      {
        scope: 'user',
        path: (home) => {
          return join(home, '.cursor', 'rules');
        },
      },
    ],
  },
  antigravity: {
    mcp: [
      {
        scope: 'user',
        path: (home) => {
          return join(home, '.gemini', 'config', 'mcp_config.json');
        },
        read: topLevel('mcpServers'),
      },
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, '.agents', 'mcp_config.json');
        },
        read: topLevel('mcpServers'),
      },
    ],
    rules: [
      {
        scope: 'project',
        path: (_home, project) => {
          return join(project, 'AGENTS.md');
        },
      },
      {
        scope: 'user',
        path: (home) => {
          return join(home, '.gemini', 'GEMINI.md');
        },
      },
    ],
  },
};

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
