import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { type AgentId, isAgentId } from '@config/agents';

import {
  EDITED_KEYS,
  MAX_RULE_LENGTH,
  MAX_RULES,
  PERMISSION_KEYS,
  SURFACES,
  type SurfaceSpec,
} from './constants';
import {
  readJsonSurface,
  readRoot,
  readTomlSurface,
} from './utils/settingsReadUtils';

import type { JsonObject } from '@utils/jsonUtils';
import type {
  AgentSettingsSurface,
  EnvEntry,
  ScopeSettings,
  SettingsPatch,
  SettingsScope,
} from './types';

export * from './types';

const settingsScopes: readonly SettingsScope[] = [
  'user',
  'project',
  'local',
];

const isScope = (value: string): value is SettingsScope => {
  return settingsScopes
    .some((scope) => {
      return scope === value;
    });
};

export const isSettingsScope = isScope;

// The agents SURFACES covers, checked against config's picker list in a test.
const surfacedAgentsWith = (
  predicate: (specs: readonly SurfaceSpec[]) => boolean,
): readonly AgentId[] => {
  return Object.entries(SURFACES)
    .flatMap(([key, specs]) => {
      const pair = isAgentId(key) && predicate(specs) ? [key] : [];
      return pair;
    });
};

export const surfacedAgents: readonly AgentId[] = surfacedAgentsWith(() => {
  return true;
});

// The agents whose surfaces include a file inside the project.
export const projectScopedAgents: readonly AgentId[] = surfacedAgentsWith((specs) => {
  return specs
    .some((spec) => {
      return spec.scope !== 'user';
    });
});

// The files an agent merges, in the order it merges them. Every scope but the
// user's needs a project path, so without one only that scope resolves.
export const settingsSurfacesFor = (
  agent: AgentId,
  projectPath: string,
  home: string = homedir(),
  claudeDir: string = join(home, '.claude'),
): readonly AgentSettingsSurface[] => {
  return (SURFACES[agent] ?? [])
    .flatMap((spec) => {
      if (spec.scope !== 'user' && projectPath.length === 0) {
        return [];
      }

      const pair = [{
        scope: spec.scope,
        format: spec.format,
        editable: spec.editable,
        path: spec.path(home, projectPath, claudeDir),
      }];
      return pair;
    });
};

// A surface that is not editable still reports its keys: knowing which file
// carries a setting is the hard part, and reading is safe where writing is a guess.
export const readAgentSettings = async (
  agent: AgentId,
  projectPath: string,
  home?: string,
  claudeDir?: string,
): Promise<readonly ScopeSettings[]> => {
  const mapped = settingsSurfacesFor(agent, projectPath, home, claudeDir)
    .map(async (surface) => {
      if (surface.format === 'toml') {
        return readTomlSurface(surface);
      }

      const read = await readJsonSurface(surface);

      const entry = {
        ...read,
        format: surface.format,
        editable: surface.editable,
      };
      return entry;
    });
  return Promise.all(mapped);
};

const cleanRules = (rules: readonly string[]): readonly string[] => {
  const seen = new Set<string>();

  for (const rule of rules) {
    const trimmed = rule.trim();

    if (trimmed.length > 0 && trimmed.length <= MAX_RULE_LENGTH) {
      seen.add(trimmed);
    }
  }

  const texts: readonly string[] = [...seen].slice(0, MAX_RULES);
  return texts;
};

const cleanEnv = (entries: readonly EnvEntry[]): JsonObject => {
  const result: Record<string, string> = {};

  for (const entry of entries) {
    const name = entry.name.trim();

    if (name.length > 0 && name.length <= MAX_RULE_LENGTH) {
      result[name] = entry.value;
    }
  }

  return result;
};

// Replaces only the two blocks this editor owns and writes the rest back untouched:
// a settings file also holds hooks and a status line, and losing those is the bug.
export const writeScopeSettings = async (
  scope: SettingsScope,
  projectPath: string,
  patch: SettingsPatch,
  home?: string,
  agent: AgentId = 'claude',
  claudeDir?: string,
): Promise<ScopeSettings> => {
  if (scope !== 'user' && projectPath.length === 0) {
    throw new Error('Select a project before editing its settings.');
  }

  // The guard belongs here rather than only in the view, because a request that
  // reaches the service directly must be refused too.
  const surface = settingsSurfacesFor(agent, projectPath, home, claudeDir)
    .find((entry) => {
      return entry.scope === scope;
    });

  if (surface == null) {
    throw new Error('This agent has no settings file for that scope.');
  }

  if (!surface.editable) {
    throw new Error('This agent\'s settings are read-only here.');
  }

  const { path } = surface;
  const { root, exists } = await readRoot(path);

  if (exists && root == null) {
    throw new Error('This settings file is not valid JSON. Fix it by hand before editing here.');
  }

  const filled = PERMISSION_KEYS
    .map((key) => {
      const entry = {
        key,
        rules: cleanRules(patch.permissions[key]),
      };
      return entry;
    })
    .filter((entry) => {
      return entry.rules.length > 0;
    });
  const env = cleanEnv(patch.env);
  const preserved = Object.fromEntries(Object.entries(root ?? {})
    .filter(([key]) => {
      return !EDITED_KEYS.has(key);
    }));
  const permissions = Object.fromEntries(filled
    .map((entry) => {
      const rule: [string, typeof entry.rules] = [entry.key, entry.rules];

      return rule;
    }));
  const next: JsonObject = {
    ...preserved,
    ...(filled.length === 0 ? {} : { permissions }),
    ...(Object.keys(env).length === 0 ? {} : { env }),
  };

  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(next, null, 2)}\n`, 'utf8');

  return readJsonSurface(surface);
};
