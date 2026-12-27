import { readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

import type { AgentId } from '@config/agents';

// The two that always resolve, so a caller reading either never checks for empty.
export interface RequiredAgentPaths {
  readonly claude: readonly [string, ...string[]];
  readonly codex: readonly [string, ...string[]];
}

export type AgentPathMap = Readonly<Record<AgentId, readonly string[]>> & RequiredAgentPaths;

export interface RootResolutionOptions {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly home?: string | undefined;
  readonly platform?: NodeJS.Platform | undefined;
}

/*
 * CLAUDE_CONFIG_DIR only reaches this process when whatever launched it set the
 * variable, which a shell alias never does. Found by name instead, case-insensitive
 * because NTFS does not distinguish them.
 */
const siblingRoots = (home: string, defaultName: string): readonly string[] => {
  const needle = defaultName.toLowerCase();

  try {
    const siblings = readdirSync(home, { withFileTypes: true })
      .filter((entry) => {
        return entry.isDirectory() && entry.name
          .toLowerCase()
          .startsWith(needle);
      });
    const paths = siblings
      .map((entry) => {
        return join(home, entry.name);
      });

    return paths
      .sort((left, right) => {
        return left.localeCompare(right, undefined, { sensitivity: 'base' });
      });
  }
  catch {
    return [];
  }
};

// The default stays first: a rename or delete always targets index 0, so it
// can never be displaced by a sibling found this way.
const withSiblings = (primary: string, home: string, defaultName: string): readonly [string, ...string[]] => {
  const items: readonly [string, ...string[]] = [primary, ...siblingRoots(home, defaultName)
    .filter((root) => {
      return root !== primary;
    })];
  return items;
};

export const CLAUDE_HOME_NAME = '.claude';
export const CODEX_HOME_NAME = '.codex';

/*
 * Undefined for the plain default name and for a root following no convention, so
 * this can be called on every root rather than only the known siblings.
 */
export const rootProfileLabel = (root: string, defaultName: string): string | undefined => {
  const name = basename(root);
  const needle = defaultName.toLowerCase();

  if (name.toLowerCase() === needle || !name
    .toLowerCase()
    .startsWith(needle)) {
    return undefined;
  }

  const suffix = name
    .slice(defaultName.length)
    .replace(/^[-_.\s]+/, '');

  return suffix.length === 0
    ? undefined
    : `${suffix
      .charAt(0)
      .toUpperCase()}${suffix
      .slice(1)
      .toLowerCase()}`;
};

const envPath = (
  env: Readonly<Record<string, string | undefined>>,
  key: string,
  fallback: string,
): string => {
  const value = env[key];

  return value != null && value.length > 0 ? value : fallback;
};

const editorStorage = (home: string, platform: NodeJS.Platform, editor: string): string => {
  if (platform === 'darwin') {
    return join(home, 'Library', 'Application Support', editor, 'User');
  }

  if (platform === 'win32') {
    return join(home, 'AppData', 'Roaming', editor, 'User');
  }

  return join(home, '.config', editor, 'User');
};

export const resolveAgentPaths = ({
  env,
  home = homedir(),
  platform = process.platform,
}: RootResolutionOptions): AgentPathMap => {
  const vscode = editorStorage(home, platform, 'Code');
  const cursor = editorStorage(home, platform, 'Cursor');

  const primary = envPath(env, 'CLAUDE_CONFIG_DIR', join(home, CLAUDE_HOME_NAME));
  const path = envPath(env, 'CODEX_HOME', join(home, CODEX_HOME_NAME));
  const agentPathMap: AgentPathMap = {
    antigravity: [
      join(home, '.gemini', 'antigravity-cli'),
      join(home, '.gemini', 'antigravity'),
    ],
    claude: withSiblings(primary, home, CLAUDE_HOME_NAME),
    codebuddy: [join(home, '.codebuddy')],
    codex: withSiblings(path, home, CODEX_HOME_NAME),
    copilot: [join(vscode, 'workspaceStorage')],
    cursor: [
      join(cursor, 'globalStorage', 'state.vscdb'),
      join(cursor, 'workspaceStorage'),
      join(home, '.cursor'),
    ],
    ompi: [join(home, '.omp', 'agent', 'sessions')],
    pi: [join(home, '.pi', 'agent', 'sessions')],
  };
  return agentPathMap;
};
