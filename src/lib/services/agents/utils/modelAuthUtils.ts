import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { readJsonFile } from '@utils/jsonFileUtils';
import { isJsonObject } from '@utils/jsonUtils';

import type { ManagedAgentId } from '@config/agents';

// Each format carries its own shape: this is where agents diverge, so it is not
// abstracted into a shared interface.
export interface ClaudeModelAuth {
  readonly format: 'claude';
  readonly model: string | undefined;
  readonly authMethod: 'api-key' | 'oauth' | 'env' | 'none';
}

export interface CodexModelAuth {
  readonly format: 'codex';
  readonly model: string | undefined;
  readonly provider: string | undefined;
  readonly authMethod: 'oauth' | 'api-key' | 'none';
}

export interface CopilotModelAuth {
  readonly format: 'copilot';
  readonly model: string | undefined;
}

export interface AntigravityModelAuth {
  readonly format: 'antigravity';
  readonly model: string | undefined;
}

export interface CursorModelAuth {
  readonly format: 'cursor';
}

export type ModelAuthState
  = | AntigravityModelAuth
    | ClaudeModelAuth
    | CodexModelAuth
    | CopilotModelAuth
    | CursorModelAuth;

const readClaudeModelAuth = async (claudeDir: string): Promise<ModelAuthState> => {
  const parsed = await readJsonFile(join(claudeDir, 'settings.json'));
  const settings = isJsonObject(parsed) ? parsed : {};
  const model = typeof settings.model === 'string' ? settings.model : undefined;
  const env = isJsonObject(settings.env) ? settings.env : {};

  let authMethod: 'api-key' | 'oauth' | 'env' | 'none' = 'none';
  if (typeof env.ANTHROPIC_API_KEY === 'string') {
    authMethod = 'api-key';
  }
  else if (typeof env.ANTHROPIC_AUTH_TOKEN === 'string') {
    authMethod = 'oauth';
  }
  else if (Object.keys(env).length > 0) {
    authMethod = 'env';
  }

  return {
    format: 'claude',
    model,
    authMethod,
  };
};

// Codex keeps model selection in TOML and credentials in a sidecar JSON file.
const readCodexModelAuth = async (home: string): Promise<ModelAuthState> => {
  let model: string | undefined;
  let provider: string | undefined;

  try {
    const content = await readFile(join(home, '.codex', 'config.toml'), 'utf8');
    const lines = content.split('\n');
    let inModelSection = false;

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        inModelSection = trimmed === '[model]';
        continue;
      }

      if (!inModelSection) {
        continue;
      }

      const match = /^(\w+)\s*=\s*"([^"]*)"/u.exec(trimmed);
      if (match?.[1] === 'model') {
        model = match[2];
      }
      if (match?.[1] === 'provider') {
        provider = match[2];
      }
    }
  }
  catch {
    // No config file means no model or provider to report.
  }

  let authMethod: 'oauth' | 'api-key' | 'none' = 'none';
  const authParsed = await readJsonFile(join(home, '.codex', 'auth.json'));

  if (isJsonObject(authParsed)) {
    authMethod = isJsonObject(authParsed.tokens)
      ? 'oauth'
      : 'api-key';
  }

  return {
    format: 'codex',
    model,
    provider,
    authMethod,
  };
};

export const readModelAuth = async (
  agent: ManagedAgentId,
  home = homedir(),
  claudeDir = join(home, '.claude'),
): Promise<ModelAuthState> => {
  switch (agent) {
    case 'claude':
      return readClaudeModelAuth(claudeDir);
    case 'codex':
      return readCodexModelAuth(home);
    case 'copilot':
      return {
        format: 'copilot',
        model: undefined,
      };
    case 'antigravity':
      return {
        format: 'antigravity',
        model: undefined,
      };
    case 'cursor':
      return { format: 'cursor' };
  }
};
