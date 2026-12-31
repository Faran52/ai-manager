import { constants } from 'node:fs';
import { access, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import {
  isAbsolute,
  join,
  resolve,
} from 'node:path';

import { readJsonFile } from '@utils/jsonFileUtils';
import {
  isJsonArray,
  isJsonObject,
  type JsonValue,
  objectAt,
  valueAt,
} from '@utils/jsonUtils';

import { BUILTIN_MARKETPLACE } from './pluginsUtils';
import { CLAUDE_HOME_NAME, rootProfileLabel } from './rootsUtils';
import { defaultClaudeDir } from './setupSpecUtils';

import type { AgentId } from '@config/agents';

// What is wrong, by name: the page puts it into words in the reader's language.
export type SetupProblem =
  | 'hookMissing'
  | 'marketplaceMissing'
  | 'marketplaceUnknown'
  | 'serverMissing'
  | 'serverUnapproved';

export interface SetupFinding {
  readonly agent: AgentId;
  // The Claude profile the finding belongs to; see AgentSetup.profile.
  readonly profile?: string | undefined;
  readonly kind: 'hook' | 'marketplace' | 'plugin' | 'mcp';
  readonly problem: SetupProblem;
  readonly detail: string;
}

interface CodexMcpServer {
  readonly name: string;
  readonly command: string | undefined;
  readonly enabled: boolean;
}

// A nested table ends the server own fields, so reading NODE_REPL_NODE_PATH out
// of an env block as though it were the command is what this guards against.
interface CodexMcpFields {
  command: string | undefined;
  enabled: boolean;
}

interface McpApprovals {
  readonly projectMcp: JsonValue;
  readonly userConfig: JsonValue;
  readonly userSettings: JsonValue;
  readonly projectSettings: JsonValue;
  readonly localSettings: JsonValue;
}

const stringsAt = (parsed: JsonValue | undefined, key: string): readonly string[] => {
  const value = valueAt(parsed, key);

  return (isJsonArray(value) ? value : [])
    .flatMap((entry) => {
      const pair = typeof entry === 'string' ? [entry] : [];
      return pair;
    });
};

const QUOTES = ["'", '"'];

const firstToken = (command: string): string | undefined => {
  const trimmed = command.trimStart();
  const quote = QUOTES
    .find((candidate) => {
      return trimmed.startsWith(candidate);
    });

  if (quote == null) {
    return trimmed.split(/\s/u)[0];
  }

  const close = trimmed.indexOf(quote, 1);

  return close > 1 ? trimmed.slice(1, close) : undefined;
};

// A bare command resolves through PATH, which this cannot see, so only paths are checked.
const hookScriptPath = (command: string): string | undefined => {
  const token = firstToken(command);

  return token?.includes('/') === true ? token : undefined;
};

const hookCommands = (settings: JsonValue): readonly string[] => {
  return Object.values(objectAt(settings, 'hooks') ?? {})
    .flatMap((matchers) => {
      return (isJsonArray(matchers) ? matchers : [])
        .flatMap((matcher) => {
          const entries = isJsonObject(matcher) ? matcher.hooks : undefined;

          return (isJsonArray(entries) ? entries : [])
            .flatMap((entry) => {
              const command = isJsonObject(entry) ? entry.command : undefined;

              const pair = typeof command === 'string' ? [command] : [];
              return pair;
            });
        });
    });
};

const brokenHooks = async (settings: JsonValue): Promise<readonly SetupFinding[]> => {
  const paths = hookCommands(settings)
    .flatMap((command) => {
      const path = hookScriptPath(command);

      const pair = path == null ? [] : [path];
      return pair;
    });
  const checked = await Promise.all(paths
    .map(async (path) => {
      try {
        await access(path, constants.X_OK);

        return [];
      }
      catch {
        const pair = [{
          agent: 'claude' as const,
          kind: 'hook' as const,
          problem: 'hookMissing',
          detail: path,
        }] as const;
        return pair;
      }
    }));

  return checked.flat();
};

const unknownMarketplaces = (settings: JsonValue, known: JsonValue): readonly SetupFinding[] => {
  const names = new Set([
    BUILTIN_MARKETPLACE,
    ...Object.keys(isJsonObject(known) ? known : {}),
    ...Object.keys(objectAt(settings, 'extraKnownMarketplaces') ?? {}),
  ]);

  return Object.keys(objectAt(settings, 'enabledPlugins') ?? {})
    .filter((entry) => {
      const marketplace = entry.split('@')[1];

      return marketplace != null && !names.has(marketplace);
    })
    .map((entry) => {
      const finding: SetupFinding = {
        agent: 'claude',
        kind: 'plugin',
        problem: 'marketplaceUnknown',
        detail: entry,
      };

      return finding;
    });
};

// A relative directory source resolves against the settings file that declared it.
const missingMarketplaceDirs = async (
  settings: JsonValue,
  base: string,
): Promise<readonly SetupFinding[]> => {
  const entries = Object.entries(objectAt(settings, 'extraKnownMarketplaces') ?? {});
  const checked = await Promise.all(entries
    .map(async ([name, value]) => {
      const source = isJsonObject(value) ? value.source : undefined;
      const kind = isJsonObject(source) ? source.source : undefined;
      const path = isJsonObject(source) ? source.path : undefined;

      if (kind !== 'directory' || typeof path !== 'string') {
        return [];
      }

      const absolute = isAbsolute(path) ? path : resolve(base, path);

      try {
        await access(absolute, constants.R_OK);

        return [];
      }
      catch {
        const pair = [{
          agent: 'claude' as const,
          kind: 'marketplace' as const,
          problem: 'marketplaceMissing',
          detail: `${name} → ${absolute}`,
        }] as const;
        return pair;
      }
    }));

  return checked.flat();
};

// Any settings file can approve or refuse a server, but Claude Code ignores an
// approval committed to the project's own file until the folder is trusted.
const unapprovedMcp = (
  {
    projectMcp,
    userConfig,
    userSettings,
    projectSettings,
    localSettings,
  }: McpApprovals,
  projectPath: string,
): readonly SetupFinding[] => {
  const entry = objectAt(objectAt(userConfig, 'projects'), projectPath);
  const trusted = valueAt(entry, 'hasTrustDialogAccepted') === true;
  const refusing = [
    entry,
    userSettings,
    projectSettings,
    localSettings,
  ];
  const approving = [
    entry,
    userSettings,
    localSettings,
    ...(trusted ? [projectSettings] : []),
  ];
  const all = approving
    .some((settings) => {
      return valueAt(settings, 'enableAllProjectMcpServers') === true;
    });
  const decided = new Set([
    ...approving
      .flatMap((settings) => {
        return stringsAt(settings, 'enabledMcpjsonServers');
      }),
    ...refusing
      .flatMap((settings) => {
        return stringsAt(settings, 'disabledMcpjsonServers');
      }),
  ]);

  return Object.keys(objectAt(projectMcp, 'mcpServers') ?? {})
    .filter((name) => {
      return !all && !decided.has(name);
    })
    .map((name) => {
      const finding: SetupFinding = {
        agent: 'claude',
        kind: 'mcp',
        problem: 'serverUnapproved',
        detail: name,
      };

      return finding;
    });
};

const TABLE = 'mcp_servers.';

const unquoted = (value: string): string => {
  const trimmed = value.trim();
  const quote = QUOTES
    .find((candidate) => {
      return trimmed.startsWith(candidate);
    });

  if (quote == null) {
    return trimmed;
  }

  const close = trimmed.indexOf(quote, 1);

  return close > 1 ? trimmed.slice(1, close) : trimmed;
};

const serverName = (header: string): string | undefined => {
  const inner = header.slice(1, -1);

  if (!inner.startsWith(TABLE)) {
    return undefined;
  }

  const rest = unquoted(inner.slice(TABLE.length));

  return rest.includes('.') ? undefined : rest;
};

const assign = (fields: CodexMcpFields, key: string, value: string): void => {
  if (key === 'command') {
    fields.command = unquoted(value);
  }

  if (key === 'enabled') {
    fields.enabled = unquoted(value) !== 'false';
  }
};

const codexMcpServers = async (file: string): Promise<readonly CodexMcpServer[]> => {
  let content = '';

  try {
    content = await readFile(file, 'utf8');
  }
  catch {
    return [];
  }

  const servers = new Map<string, CodexMcpFields>();
  let current: CodexMcpFields | undefined;

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    const split = trimmed.indexOf('=');

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      const name = serverName(trimmed);

      if (name == null) {
        current = undefined;
      }
      else {
        current = {
          command: undefined,
          enabled: true,
        };

        servers.set(name, current);
      }
    }
    else if (current != null && split > 0) {
      assign(current, trimmed
        .slice(0, split)
        .trim(), trimmed.slice(split + 1));
    }
  }

  const mcpServers: readonly CodexMcpServer[] = [...servers.entries()]
    .map(([name, fields]) => {
      const entry = {
        name,
        ...fields,
      } as const;
      return entry;
    });
  return mcpServers;
};

/*
 * Only an absolute command names a file this can look for: a bare name resolves
 * through PATH, and reporting either as missing is a finding nobody can act on.
 */
const brokenCodexMcp = async (file: string): Promise<readonly SetupFinding[]> => {
  const servers = await codexMcpServers(file);
  const checked = await Promise.all(servers
    .map(async (server) => {
      if (!server.enabled || server.command == null || !isAbsolute(server.command)) {
        return [];
      }

      try {
        await access(server.command, constants.X_OK);

        return [];
      }
      catch {
        const pair = [{
          agent: 'codex' as const,
          kind: 'mcp' as const,
          problem: 'serverMissing',
          detail: `${server.name} \u2192 ${server.command}`,
        }] as const;
        return pair;
      }
    }));

  return checked.flat();
};

const validateClaudeSetup = async (
  projectPath: string,
  home: string,
  claudeDir: string,
): Promise<readonly SetupFinding[]> => {
  const userConfigPath = claudeDir === defaultClaudeDir(home)
    ? join(home, '.claude.json')
    : join(claudeDir, '.claude.json');
  const path = join(claudeDir, 'settings.json');
  const jsonFile = projectPath.length === 0
    ? null
    : readJsonFile(join(projectPath, '.claude', 'settings.json'));
  const localFile = projectPath.length === 0
    ? null
    : readJsonFile(join(projectPath, '.claude', 'settings.local.json'));
  const claudeDirPath = join(claudeDir, 'plugins', 'known_marketplaces.json');
  const file = projectPath.length === 0 ? null : readJsonFile(join(projectPath, '.mcp.json'));
  const [
    userSettings,
    projectSettings,
    localSettings,
    known,
    userConfig,
    projectMcp,
  ] = await Promise.all([
    readJsonFile(path),
    jsonFile,
    localFile,
    readJsonFile(claudeDirPath),
    readJsonFile(userConfigPath),
    file,
  ]);

  const [
    userHooks,
    projectHooks,
    userDirs,
    projectDirs,
  ] = await Promise.all([
    brokenHooks(userSettings),
    brokenHooks(projectSettings),
    missingMarketplaceDirs(userSettings, home),
    missingMarketplaceDirs(projectSettings, projectPath),
  ]);

  const approvals: McpApprovals = {
    projectMcp,
    userConfig,
    userSettings,
    projectSettings,
    localSettings,
  };
  const setupFindings: readonly SetupFinding[] = [
    ...userHooks,
    ...projectHooks,
    ...userDirs,
    ...projectDirs,
    ...unknownMarketplaces(userSettings, known),
    ...unknownMarketplaces(projectSettings, known),
    ...unapprovedMcp(approvals, projectPath),
  ];
  return setupFindings;
};

// Every finding names a file or entry the reader can fix; nothing here changes anything.
export const validateAgentSetup = async (
  agent: AgentId,
  projectPath: string,
  home = homedir(),
  claudeDir = defaultClaudeDir(home),
): Promise<readonly SetupFinding[]> => {
  if (agent === 'claude') {
    const profile = rootProfileLabel(claudeDir, CLAUDE_HOME_NAME);

    const claudeSetup = (await validateClaudeSetup(projectPath, home, claudeDir));
    return claudeSetup
      .map((finding) => {
        const entry = {
          ...finding,
          profile,
        } as const;
        return entry;
      });
  }

  const codexConfig = join(home, '.codex', 'config.toml');

  return agent === 'codex' ? brokenCodexMcp(codexConfig) : [];
};
