import { readFile } from 'node:fs/promises';

import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  type JsonValue,
  parseJsonContainer,
} from '@utils/jsonUtils';

import { EDITED_KEYS, EMPTY_PERMISSIONS } from '../constants';

import type {
  AgentSettingsSurface,
  EnvEntry,
  ScopeSettings,
  SettingsPermissions,
} from '../types';

interface SettingsFileRoot {
  readonly root: JsonObject | undefined;
  readonly exists: boolean;
}

const stringList = (value: JsonValue | undefined): readonly string[] => {
  if (!isJsonArray(value)) {
    return [];
  }

  return value
    .filter((entry) => {
      return typeof entry === 'string';
    });
};

const envEntries = (value: JsonValue | undefined): readonly EnvEntry[] => {
  if (!isJsonObject(value)) {
    return [];
  }

  return Object.entries(value)
    .flatMap(([name, raw]) => {
      const pair = typeof raw === 'string'
        ? [{
            name,
            value: raw,
          }]
        : [];
      return pair;
    });
};

const permissionsFrom = (root: JsonObject): SettingsPermissions => {
  const block = isJsonObject(root.permissions) ? root.permissions : undefined;

  const settingsPermissions: SettingsPermissions = {
    allow: stringList(block?.allow),
    deny: stringList(block?.deny),
    ask: stringList(block?.ask),
    additionalDirectories: stringList(block?.additionalDirectories),
  };
  return settingsPermissions;
};

export const readRoot = async (path: string): Promise<SettingsFileRoot> => {
  let text: string;

  try {
    text = await readFile(path, 'utf8');
  }
  catch {
    const settingsFileRoot: SettingsFileRoot = {
      root: undefined,
      exists: false,
    };
    return settingsFileRoot;
  }

  const parsed = parseJsonContainer(text);

  const fileRoot: SettingsFileRoot = {
    root: isJsonObject(parsed) ? parsed : undefined,
    exists: true,
  };
  return fileRoot;
};

const HELD_MAX = 60;

const heldScalar = (value: JsonValue | undefined): string => {
  return isJsonObject(value) || isJsonArray(value) ? '…' : String(value);
};

// One level deep and capped: a scalar reads as itself, a container as what it names inside.
const heldValue = (value: JsonValue | undefined): string => {
  let text = heldScalar(value);

  if (isJsonObject(value)) {
    text = Object.keys(value).join(', ');
  }
  else if (isJsonArray(value)) {
    text = value
      .map(heldScalar)
      .join(', ');
  }

  return text.length > HELD_MAX ? `${text.slice(0, HELD_MAX - 1)}…` : text;
};

export const readJsonSurface = async (surface: AgentSettingsSurface): Promise<ScopeSettings> => {
  const { scope, path } = surface;
  const { root, exists } = await readRoot(path);

  if (root == null) {
    const scopeSettings: ScopeSettings = {
      scope,
      path,
      exists,
      readable: !exists,
      permissions: EMPTY_PERMISSIONS,
      env: [],
      preservedKeys: [],
    };
    return scopeSettings;
  }

  const settings: ScopeSettings = {
    scope,
    path,
    exists,
    readable: true,
    permissions: permissionsFrom(root),
    env: envEntries(root.env),
    preservedKeys: Object.keys(root)
      .filter((key) => {
        return !EDITED_KEYS.has(key);
      })
      .map((name) => {
        const entry = {
          name,
          value: heldValue(root[name]),
        };
        return entry;
      }),
  };
  return settings;
};

// Naming what a file holds is enough to say where a setting lives, without
// adding a TOML dependency to write it.
const tomlKeys = (text: string): readonly string[] => {
  const keys: string[] = [];
  let inTable = false;

  for (const line of text.split('\n')) {
    const trimmed = line.trim();

    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue;
    }

    if (trimmed.startsWith('[')) {
      inTable = true;

      const header = trimmed.slice(1, trimmed.indexOf(']'));

      const named = header
        .replace(/^\[/u, '')
        .trim();

      if (named.length > 0) {
        /*
         * Only the outermost name: Codex writes a table per project and per plugin,
         * so full paths listed hundreds of keys for a question about areas.
         */
        keys.push(named
          .split('.', 1)
          .join(''));
      }

      continue;
    }

    /*
     * A key under a table belongs to the table its header already named. Collecting
     * these too listed sixty keys for a file configuring thirteen areas.
     */
    if (inTable) {
      continue;
    }

    const equals = trimmed.indexOf('=');

    if (equals > 0) {
      keys.push(trimmed
        .slice(0, equals)
        .trim());
    }
  }

  const texts: readonly string[] = [...new Set(keys)];
  return texts;
};

export const readTomlSurface = async (
  surface: AgentSettingsSurface,
): Promise<ScopeSettings> => {
  let text: string;

  try {
    text = await readFile(surface.path, 'utf8');
  }
  catch {
    const scopeSettings: ScopeSettings = {
      scope: surface.scope,
      path: surface.path,
      exists: false,
      readable: true,
      permissions: EMPTY_PERMISSIONS,
      env: [],
      preservedKeys: [],
      format: surface.format,
      editable: surface.editable,
    };
    return scopeSettings;
  }

  const settings: ScopeSettings = {
    scope: surface.scope,
    path: surface.path,
    exists: true,
    readable: true,
    permissions: EMPTY_PERMISSIONS,
    env: [],
    preservedKeys: tomlKeys(text)
      .map((name) => {
        const entry = { name };
        return entry;
      }),
    format: surface.format,
    editable: surface.editable,
  };
  return settings;
};
