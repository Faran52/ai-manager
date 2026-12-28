import { homedir } from 'node:os';

import {
  type ClaudeCliResult,
  type ClaudeCliRunner,
  runClaudeCli,
} from './claudeCliUtils';

import type { SetupScope } from './setupSpecUtils';

export type PluginActionName = 'install' | 'enable' | 'disable';

export interface PluginActionRequest {
  readonly action: PluginActionName;
  readonly plugin: string;
  readonly scope: SetupScope;
  readonly projectPath: string;
  readonly home?: string | undefined;
  // The profile's config dir, when the action targets a sibling profile.
  readonly claudeDir?: string | undefined;
}

const BASE_ARGS: Record<PluginActionName, readonly string[]> = {
  disable: ['plugin', 'disable'],
  enable: ['plugin', 'enable'],
  install: ['plugin', 'install'],
};

/*
 * The registry files belong to the CLI, so every mutation goes through it. -y is
 * mandatory: the shell is never a TTY, and a prompt would hang instead of failing.
 */
export const pluginActionArgs = (request: PluginActionRequest): readonly string[] => {
  const base = [
    ...BASE_ARGS[request.action],
    request.plugin,
    '-s',
    request.scope,
  ];

  const texts: readonly string[] = request.action === 'install' ? [...base, '-y'] : base;
  return texts;
};

// A project-scoped action resolves the project from the working directory.
export const pluginActionCwd = (request: PluginActionRequest): string => {
  if (request.scope === 'project') {
    return request.projectPath;
  }

  return request.home ?? homedir();
};

export const runPluginAction = (
  request: PluginActionRequest,
  run: ClaudeCliRunner = runClaudeCli,
): Promise<ClaudeCliResult> => {
  const args = pluginActionArgs(request);
  return run(args, {
    cwd: pluginActionCwd(request),
    claudeDir: request.claudeDir,
  });
};
