export type SettingsScope = 'user' | 'project' | 'local';

export type SettingsFormat = 'json' | 'toml';

export interface AgentSettingsSurface {
  readonly scope: SettingsScope;
  readonly path: string;
  readonly format: SettingsFormat;
  /*
   * Claude settings.json is the only shape this editor understands: writing Claude
   * keys into another agent's schema invents configuration it never asked for.
   */
  readonly editable: boolean;
}

export interface SettingsPermissions {
  readonly allow: readonly string[];
  readonly deny: readonly string[];
  readonly ask: readonly string[];
  readonly additionalDirectories: readonly string[];
}

export interface PreservedKey {
  readonly name: string;
  // Absent for TOML, which is read for key names without parsing values.
  readonly value?: string | undefined;
}

export interface ScopeSettings {
  readonly scope: SettingsScope;
  readonly path: string;
  readonly exists: boolean;
  readonly readable: boolean;
  readonly permissions: SettingsPermissions;
  readonly env: readonly EnvEntry[];
  // Keys this editor does not understand, kept so a write cannot drop them.
  readonly preservedKeys: readonly PreservedKey[];
  readonly format?: SettingsFormat | undefined;
  readonly editable?: boolean | undefined;
}

export interface EnvEntry {
  readonly name: string;
  readonly value: string;
}

export interface SettingsPatch {
  readonly permissions: SettingsPermissions;
  readonly env: readonly EnvEntry[];
}
