import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  isJsonObject,
  type JsonObject,
  type JsonValue,
  parseJsonContainer,
} from '@utils/jsonUtils';

import { CLAUDE_HOME_NAME } from './rootsUtils';

import type { ManagedAgentId } from '@config/agents';

export type SetupScope = 'user' | 'project';

export interface SetupLocation {
  readonly scope: SetupScope;
  readonly path: (home: string, projectPath: string, claudeDir: string) => string;
}

export interface McpLocation extends SetupLocation {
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

export const jsonMcpNames = async (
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

export const tomlMcpNames = async (file: string): Promise<readonly string[]> => {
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

export const SPECS: Readonly<Record<ManagedAgentId, AgentSetupSpec>> = {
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
