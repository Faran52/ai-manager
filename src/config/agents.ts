export type ManagedAgentId = 'antigravity' | 'claude' | 'codex' | 'copilot' | 'cursor';

export type AgentId = ManagedAgentId | 'codebuddy' | 'ompi' | 'pi';

export type SessionArtifact = 'file' | 'directory' | 'shared-db';

export interface AgentOption {
  readonly id: AgentId;
  readonly label: string;
  readonly artifact: SessionArtifact;
  readonly canRename: boolean;
  readonly supportsSidechains?: boolean | undefined;
  readonly resumeCommand?: string | undefined;
}

export const agentOptions: readonly AgentOption[] = [
  {
    id: 'claude',
    label: 'Claude Code',
    artifact: 'file',
    canRename: true,
    supportsSidechains: true,
    resumeCommand: 'claude --resume',
  },
  {
    id: 'codex',
    label: 'Codex CLI',
    artifact: 'file',
    canRename: true,
    resumeCommand: 'codex resume',
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    artifact: 'file',
    canRename: false,
  },
  {
    id: 'cursor',
    label: 'Cursor',
    artifact: 'shared-db',
    canRename: false,
  },
  {
    id: 'antigravity',
    label: 'Antigravity',
    artifact: 'directory',
    canRename: false,
  },
  {
    id: 'codebuddy',
    label: 'CodeBuddy Code',
    artifact: 'file',
    canRename: false,
  },
  {
    id: 'pi',
    label: 'Pi',
    artifact: 'file',
    canRename: false,
  },
  {
    id: 'ompi',
    label: 'oh-my-pi',
    artifact: 'file',
    canRename: false,
  },
];

export const managedAgents: readonly ManagedAgentId[] = [
  'claude',
  'codex',
  'copilot',
  'cursor',
  'antigravity',
];

const CLAUDE_STORES = new Set<AgentId>(['claude', 'codebuddy']);

export const usesClaudeStore = (agent: AgentId): boolean => {
  return CLAUDE_STORES.has(agent);
};

const AGENTS_BY_ID = new Map<string, AgentOption>(agentOptions
  .map((option): [string, AgentOption] => {
    const pair: [string, AgentOption] = [option.id, option];
    return pair;
  }));

export const agentOption = (agent: string): AgentOption => {
  const option = AGENTS_BY_ID.get(agent);

  if (option == null) {
    throw new Error(`Unknown agent: ${agent}`);
  }

  return option;
};

export const isAgentId = (value: string): value is AgentId => {
  return AGENTS_BY_ID.has(value);
};

/*
 * A project or session found under a sibling root (".claude-personal") carries
 * that root's profile name, so its badge says which one, not "Claude Code".
 */
export const agentBadgeLabel = (agent: AgentId, profile?: string): string => {
  const { label } = agentOption(agent);

  return profile == null ? label : `${label} ${profile}`;
};

/*
 * Here rather than settingsService: the picker is client code and that module
 * reads the filesystem. A settings test asserts the two lists match.
 */
const SETTINGS_AGENTS = new Set<AgentId>(['claude', 'codex']);

export const settingsAgents: readonly AgentId[] = agentOptions
  .flatMap((option) => {
    const pair = SETTINGS_AGENTS.has(option.id) ? [option.id] : [];
    return pair;
  });

/*
 * Of those, the ones that also read a file inside the project, so the prompt to
 * pick one is shown only where it would actually reveal another scope.
 */
const PROJECT_SCOPED_SETTINGS = new Set<AgentId>(['claude']);

export const projectScopedSettingsAgents: readonly AgentId[] = agentOptions
  .flatMap((option) => {
    const pair = PROJECT_SCOPED_SETTINGS.has(option.id) ? [option.id] : [];
    return pair;
  });
