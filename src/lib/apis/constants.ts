import { isObject } from '@lib/utils/jsonUtils';

import type {
  AgentSetupResponse,
  FileHistoryResponse,
  MessagesResponse,
  MutationResponse,
  ProjectsResponse,
  RecentEditsResponse,
  ReclaimResponse,
  SearchResponse,
  SessionsResponse,
  SettingsResponse,
  StatsResponse,
  StorageResponse,
  WriteSettingsResponse,
} from './contracts';
import type { RequestName } from './messages';

/*
 * One definition per request. The guard is why the client hands back a typed
 * value without a cast: an answer that fails it is rejected, not trusted.
 */
export interface EndpointDefinition<T extends object> {
  readonly name: RequestName;
  readonly accepts: (value: object) => value is T;
  readonly label: string;
}

export const isAgentSetupResponse = (value: object): value is AgentSetupResponse => {
  return 'setups' in value && Array.isArray(value.setups);
};

const hasProjects = (value: object): value is ProjectsResponse => {
  return 'projects' in value && Array.isArray(value.projects);
};

const hasSessions = (value: object): value is SessionsResponse => {
  return 'sessions' in value && Array.isArray(value.sessions);
};

const isMessagesPage = (value: object): value is MessagesResponse => {
  return 'entries' in value && Array.isArray(value.entries) && 'total' in value;
};

const isSearchOutcome = (value: object): value is SearchResponse => {
  return 'hits' in value && Array.isArray(value.hits) && 'truncated' in value;
};

const isStatsResponse = (value: object): value is StatsResponse => {
  return 'stats' in value;
};

const isMutationResponse = (value: object): value is MutationResponse => {
  return 'ok' in value && value.ok === true;
};

const hasStorage = (value: object): value is StorageResponse => {
  return 'agents' in value && Array.isArray(value.agents) && 'totalBytes' in value;
};

const hasFiles = (value: object): value is RecentEditsResponse => {
  return 'files' in value && Array.isArray(value.files);
};

const hasReclaimResult = (value: object): value is ReclaimResponse => {
  return 'result' in value
    && isObject(value.result)
    && 'removed' in value.result
    && Array.isArray(value.result.removed);
};

const hasHistory = (value: object): value is FileHistoryResponse => {
  return 'history' in value
    && isObject(value.history)
    && 'versions' in value.history
    && Array.isArray(value.history.versions);
};

export const hasScopes = (value: object): value is SettingsResponse => {
  return 'scopes' in value && Array.isArray(value.scopes);
};

const isWrittenScope = (value: object): value is WriteSettingsResponse => {
  return 'scope' in value && isObject(value.scope);
};

export const PROJECTS: EndpointDefinition<ProjectsResponse> = {
  name: 'projects',
  accepts: hasProjects,
  label: 'project list',
};
export const SESSIONS: EndpointDefinition<SessionsResponse> = {
  name: 'sessions',
  accepts: hasSessions,
  label: 'session list',
};
export const MESSAGES: EndpointDefinition<MessagesResponse> = {
  name: 'messages',
  accepts: isMessagesPage,
  label: 'session messages',
};
export const SEARCH: EndpointDefinition<SearchResponse> = {
  name: 'search',
  accepts: isSearchOutcome,
  label: 'search results',
};
export const STATS: EndpointDefinition<StatsResponse> = {
  name: 'stats',
  accepts: isStatsResponse,
  label: 'statistics',
};
export const DELETE_SESSIONS: EndpointDefinition<MutationResponse> = {
  name: 'session-delete',
  accepts: isMutationResponse,
  label: 'session deletion',
};
export const DELETE_PROJECT: EndpointDefinition<MutationResponse> = {
  name: 'project-delete',
  accepts: isMutationResponse,
  label: 'project deletion',
};
export const AGENT_SETUP: EndpointDefinition<AgentSetupResponse> = {
  name: 'agent-setup',
  accepts: isAgentSetupResponse,
  label: 'agent setup',
};
export const PLUGIN_ACTION: EndpointDefinition<MutationResponse> = {
  name: 'plugin-action',
  accepts: isMutationResponse,
  label: 'plugin action',
};
export const STORAGE: EndpointDefinition<StorageResponse> = {
  name: 'storage',
  accepts: hasStorage,
  label: 'storage report',
};
export const RECENT_EDITS: EndpointDefinition<RecentEditsResponse> = {
  name: 'recent-edits',
  accepts: hasFiles,
  label: 'recent edits',
};
export const RECLAIM: EndpointDefinition<ReclaimResponse> = {
  name: 'storage-reclaim',
  accepts: hasReclaimResult,
  label: 'storage reclaim',
};
export const FILE_HISTORY: EndpointDefinition<FileHistoryResponse> = {
  name: 'file-history',
  accepts: hasHistory,
  label: 'file history',
};
export const SETTINGS: EndpointDefinition<SettingsResponse> = {
  name: 'settings',
  accepts: hasScopes,
  label: 'settings',
};
export const SETTINGS_WRITE: EndpointDefinition<WriteSettingsResponse> = {
  name: 'settings-write',
  accepts: isWrittenScope,
  label: 'settings save',
};
export const RENAME_SESSION: EndpointDefinition<MutationResponse> = {
  name: 'session-rename',
  accepts: isMutationResponse,
  label: 'session rename',
};

// What every change that worked is answered with.
export const DONE: MutationResponse = { ok: true };

// A write to a session file fires a burst of watch events; the page reloads the
// same list for all of them.
export const CHANGE_DEBOUNCE_MS = 300;
