import { compact } from 'es-toolkit';

import {
  hasKey,
  hasNumber,
  hasString,
  hasText,
  isObject,
} from '@lib/utils/jsonUtils';
import {
  listAgentProjects,
  listAgentSessions,
  pathsFor,
} from '@services/agents/agentsService';
import { listRecentEdits } from '@services/edits/editsService';
import { readFileHistory, readVersionDiff } from '@services/file-history/fileHistoryService';
import { searchAgentHistory } from '@services/search/searchService';
import {
  deleteProject,
  deleteSessions,
  loadSessionPage,
  renameSession,
} from '@services/session/sessionService';

import {
  clampLimit,
  clampOffset,
  RequestError,
} from '../apiHandler';
import { DONE } from '../constants';

import {
  type EndpointDeps,
  hasAgent,
  isAbsent,
  isAgent,
  isSessionsBody,
  resolveEndpointRoots,
} from './endpointDepsUtils';

import type {
  FileHistoryBody,
  FileHistoryResponse,
  LoadSessionBody,
  MessagesResponse,
  MutationResponse,
  ProjectMutationBody,
  ProjectsResponse,
  RecentEditsBody,
  RecentEditsResponse,
  SearchBody,
  SearchResponse,
  SessionMutationBody,
  SessionsResponse,
} from '../contracts';

const parseMutationBody = (body: object): SessionMutationBody | undefined => {
  if (!hasAgent(body) || !hasText(body, 'filePath') || !hasText(body, 'actualSessionId')) {
    return undefined;
  }

  const mutation: SessionMutationBody = {
    agent: body.agent,
    filePath: body.filePath,
    actualSessionId: body.actualSessionId,
  };

  return mutation;
};

const parseMutationBodies = (body: object): readonly SessionMutationBody[] => {
  if (!hasKey(body, 'sessions') || !Array.isArray(body.sessions)) {
    return [];
  }

  const targets = body.sessions
    .map((entry) => {
      return isObject(entry) ? parseMutationBody(entry) : undefined;
    });

  return targets.includes(undefined) ? [] : compact(targets);
};

const parseProjectMutationBody = (body: object): ProjectMutationBody | undefined => {
  if (!hasAgent(body) || !hasText(body, 'projectId')) {
    return undefined;
  }

  const mutation: ProjectMutationBody = {
    agent: body.agent,
    projectId: body.projectId,
  };

  return mutation;
};

const isRecentEditsBody = (body: object): body is RecentEditsBody => {
  return (isAbsent(body, 'projectId') || hasString(body, 'projectId')) && (isAbsent(body, 'agent') || hasAgent(body));
};

const isFileHistoryBody = (body: object): body is FileHistoryBody => {
  return (isAbsent(body, 'version') || hasNumber(body, 'version'))
    && hasText(body, 'sessionId')
    && hasText(body, 'path');
};

const isSearchBody = (body: object): body is SearchBody => {
  return hasString(body, 'query') && (isAbsent(body, 'projectId') || hasString(body, 'projectId'));
};

export const parseLoadSessionBody = (body: object): LoadSessionBody | undefined => {
  if (!('filePath' in body) || typeof body.filePath !== 'string' || body.filePath.length === 0) {
    return undefined;
  }

  const offset = 'offset' in body && typeof body.offset === 'number' ? body.offset : undefined;
  const limit = 'limit' in body && typeof body.limit === 'number' ? body.limit : undefined;
  const includeSidechain = 'includeSidechain' in body && body.includeSidechain === true;
  const agent = 'agent' in body && isAgent(body.agent) ? body.agent : undefined;

  const loadSessionBody: LoadSessionBody | undefined = agent == null
    ? undefined
    : {
        filePath: body.filePath,
        agent,
        offset,
        limit,
        includeSidechain,
      };
  return loadSessionBody;
};

export const handleListProjects = async (_body: object, deps?: EndpointDeps): Promise<ProjectsResponse> => {
  const agentProjects = await listAgentProjects(resolveEndpointRoots(deps));
  const response = { projects: agentProjects };
  return response;
};

export const handleListSessions = async (body: object, deps?: EndpointDeps): Promise<SessionsResponse> => {
  if (!isSessionsBody(body)) {
    throw new RequestError('A non-empty projectId is required.');
  }

  const agentSessions = await listAgentSessions(resolveEndpointRoots(deps), body.agent, body.projectId);
  const response = { sessions: agentSessions };
  return response;
};

export const handleLoadSession = async (body: object, deps?: EndpointDeps): Promise<MessagesResponse> => {
  const parsed = parseLoadSessionBody(body);

  if (parsed == null) {
    throw new RequestError('A non-empty filePath is required.');
  }

  const endpointRoots = resolveEndpointRoots(deps);
  const page = await loadSessionPage(parsed.filePath, {
    offset: clampOffset(parsed.offset),
    limit: clampLimit(parsed.limit),
    includeSidechain: parsed.includeSidechain === true,
  }, parsed.agent, pathsFor(endpointRoots, parsed.agent));

  if (page == null) {
    throw new RequestError('Session file not found.');
  }

  return page;
};

export const handleSearch = async (body: object, deps?: EndpointDeps): Promise<SearchResponse> => {
  if (!isSearchBody(body)) {
    throw new RequestError('A query string is required.');
  }

  const agentHistory = await searchAgentHistory(resolveEndpointRoots(deps), body.query, body.projectId);
  return agentHistory;
};

export const handleRecentEdits = async (body: object, deps?: EndpointDeps): Promise<RecentEditsResponse> => {
  if (!isRecentEditsBody(body)) {
    throw new RequestError('A projectId must be a string and an agent must be known.');
  }

  const recentEdits = await listRecentEdits(resolveEndpointRoots(deps), body.agent, body.projectId);
  const response = {
    files: recentEdits,
  };
  return response;
};

export const handleFileHistory = async (body: object, deps?: EndpointDeps): Promise<FileHistoryResponse> => {
  if (!isFileHistoryBody(body)) {
    throw new RequestError('A non-empty sessionId and path are required.');
  }

  const history = await readFileHistory(body.sessionId, body.path, deps?.home);
  const wanted = body.version ?? history.versions.at(-1)?.version;

  const diff = wanted == null
    ? null
    : await readVersionDiff(body.sessionId, body.path, wanted, deps?.home);

  const response = {
    history,
    diff: diff ?? null,
  };
  return response;
};

export const handleDeleteSessions = async (body: object, deps?: EndpointDeps): Promise<MutationResponse> => {
  const targets = parseMutationBodies(body);

  if (targets.length === 0) {
    throw new RequestError('At least one session target is required, and every one must be valid.');
  }

  await deleteSessions(resolveEndpointRoots(deps), targets, deps?.home);

  return DONE;
};

export const handleDeleteProject = async (body: object, deps?: EndpointDeps): Promise<MutationResponse> => {
  const target = parseProjectMutationBody(body);

  if (target == null) {
    throw new RequestError('A valid project target is required.');
  }

  await deleteProject(resolveEndpointRoots(deps), target);

  return DONE;
};

export const handleRenameSession = async (body: object, deps?: EndpointDeps): Promise<MutationResponse> => {
  const target = parseMutationBody(body);
  const title = 'title' in body && typeof body.title === 'string' ? body.title : undefined;

  if (target == null || title == null) {
    throw new RequestError('A valid session target and title are required.');
  }

  await renameSession(resolveEndpointRoots(deps), target, title);

  return DONE;
};
