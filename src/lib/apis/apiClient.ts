import {
  AGENT_SETUP,
  DELETE_PROJECT,
  DELETE_SESSIONS,
  type EndpointDefinition,
  FILE_HISTORY,
  MESSAGES,
  PLUGIN_ACTION,
  PROJECTS,
  RECENT_EDITS,
  RECLAIM,
  RENAME_SESSION,
  SEARCH,
  SESSIONS,
  SETTINGS,
  SETTINGS_WRITE,
  STATS,
  STORAGE,
} from './constants';

import type {
  AgentSetupBody,
  AgentSetupResponse,
  DeleteSessionsBody,
  FileHistoryBody,
  FileHistoryResponse,
  ListSessionsBody,
  LoadSessionBody,
  MessagesResponse,
  MutationResponse,
  PluginActionBody,
  ProjectMutationBody,
  ProjectsResponse,
  ProjectStatsBody,
  RecentEditsBody,
  RecentEditsResponse,
  ReclaimBody,
  ReclaimResponse,
  RenameSessionBody,
  SearchBody,
  SearchResponse,
  SessionsResponse,
  SettingsBody,
  SettingsResponse,
  StatsResponse,
  StorageResponse,
  WriteSettingsBody,
  WriteSettingsResponse,
} from './contracts';

const requestEndpoint = async <T extends object>(endpoint: EndpointDefinition<T>, body: object): Promise<T> => {
  const payload = await window.bindings.request(endpoint.name, body);

  if (endpoint.accepts(payload)) {
    return payload;
  }

  throw new Error(`${endpoint.label} returned an unexpected shape`);
};

export const fetchProjects = (): Promise<ProjectsResponse> => {
  return requestEndpoint(PROJECTS, {});
};

export const fetchSessions = (body: ListSessionsBody): Promise<SessionsResponse> => {
  return requestEndpoint(SESSIONS, body);
};

export const fetchMessages = (body: LoadSessionBody): Promise<MessagesResponse> => {
  return requestEndpoint(MESSAGES, body);
};

export const fetchSearch = (body: SearchBody): Promise<SearchResponse> => {
  return requestEndpoint(SEARCH, body);
};

export const fetchStats = (body: ProjectStatsBody): Promise<StatsResponse> => {
  return requestEndpoint(STATS, body);
};

export const deleteSessions = (body: DeleteSessionsBody): Promise<MutationResponse> => {
  return requestEndpoint(DELETE_SESSIONS, body);
};

export const fetchStorage = (): Promise<StorageResponse> => {
  return requestEndpoint(STORAGE, {});
};

export const fetchRecentEdits = (body: RecentEditsBody): Promise<RecentEditsResponse> => {
  return requestEndpoint(RECENT_EDITS, body);
};

export const reclaimStorage = (body: ReclaimBody): Promise<ReclaimResponse> => {
  return requestEndpoint(RECLAIM, body);
};

export const fetchFileHistory = (body: FileHistoryBody): Promise<FileHistoryResponse> => {
  return requestEndpoint(FILE_HISTORY, body);
};

export const fetchSettings = (body: SettingsBody): Promise<SettingsResponse> => {
  return requestEndpoint(SETTINGS, body);
};

export const writeSettings = (body: WriteSettingsBody): Promise<WriteSettingsResponse> => {
  return requestEndpoint(SETTINGS_WRITE, body);
};

export const deleteProject = (body: ProjectMutationBody): Promise<MutationResponse> => {
  return requestEndpoint(DELETE_PROJECT, body);
};

export const renameSession = (body: RenameSessionBody): Promise<MutationResponse> => {
  return requestEndpoint(RENAME_SESSION, body);
};

export const fetchAgentSetup = (body: AgentSetupBody): Promise<AgentSetupResponse> => {
  return requestEndpoint(AGENT_SETUP, body);
};

export const postPluginAction = (body: PluginActionBody): Promise<MutationResponse> => {
  return requestEndpoint(PLUGIN_ACTION, body);
};
