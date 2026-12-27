import { hasText } from '@lib/utils/jsonUtils';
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
  deleteSession,
  loadSessionPage,
  renameSession,
} from '@services/session/sessionService';

import {
  clampLimit,
  clampOffset,
  jsonError,
  jsonOk,
  readJsonObject,
  withJsonErrors,
} from '../apiHandler';
import { BAD_REQUEST, NOT_FOUND } from '../constants';

import {
  type EndpointDeps,
  hasAgent,
  isAgent,
  isSessionsBody,
  resolveEndpointRoots,
} from './endpointDepsUtils';

import type {
  FileHistoryBody,
  LoadSessionBody,
  ProjectMutationBody,
  RecentEditsBody,
  SearchBody,
  SessionMutationBody,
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
  if ('projectId' in body && typeof body.projectId !== 'string') {
    return false;
  }

  return !('agent' in body) || isAgent(body.agent);
};

const isFileHistoryBody = (body: object): body is FileHistoryBody => {
  if ('version' in body && typeof body.version !== 'number') {
    return false;
  }

  return hasText(body, 'sessionId') && hasText(body, 'path');
};

const isSearchBody = (body: object): body is SearchBody => {
  if (!('query' in body) || typeof body.query !== 'string') {
    return false;
  }

  return !('projectId' in body) || typeof body.projectId === 'string';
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

export const handleListProjects = (deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const agentProjects = await listAgentProjects(resolveEndpointRoots(deps));
    return jsonOk({ projects: agentProjects });
  });
};

export const handleListSessions = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);

    if (body == null || !isSessionsBody(body)) {
      return jsonError(BAD_REQUEST, 'A non-empty projectId is required.');
    }

    const agentSessions = await listAgentSessions(resolveEndpointRoots(deps), body.agent, body.projectId);
    return jsonOk({ sessions: agentSessions });
  });
};

export const handleLoadSession = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);
    const parsed = body != null ? parseLoadSessionBody(body) : undefined;

    if (parsed == null) {
      return jsonError(BAD_REQUEST, 'A non-empty filePath is required.');
    }

    const endpointRoots = resolveEndpointRoots(deps);
    const page = await loadSessionPage(parsed.filePath, {
      offset: clampOffset(parsed.offset),
      limit: clampLimit(parsed.limit),
      includeSidechain: parsed.includeSidechain === true,
    }, parsed.agent, pathsFor(endpointRoots, parsed.agent));

    if (page == null) {
      return jsonError(NOT_FOUND, 'Session file not found.');
    }

    return jsonOk(page);
  });
};

export const handleSearch = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);

    if (body == null || !isSearchBody(body)) {
      return jsonError(BAD_REQUEST, 'A query string is required.');
    }

    const agentHistory = await searchAgentHistory(resolveEndpointRoots(deps), body.query, body.projectId);
    return jsonOk(agentHistory);
  });
};

export const handleRecentEdits = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);

    if (body == null || !isRecentEditsBody(body)) {
      return jsonError(BAD_REQUEST, 'A projectId must be a string and an agent must be known.');
    }

    const recentEdits = await listRecentEdits(resolveEndpointRoots(deps), body.agent, body.projectId);
    return jsonOk({
      files: recentEdits,
    });
  });
};

export const handleFileHistory = async (
  request: Request,
  deps?: EndpointDeps,
): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);

    if (body == null || !isFileHistoryBody(body)) {
      return jsonError(BAD_REQUEST, 'A non-empty sessionId and path are required.');
    }

    const history = await readFileHistory(body.sessionId, body.path, deps?.home);
    const wanted = body.version ?? history.versions.at(-1)?.version;

    const diff = wanted == null
      ? null
      : await readVersionDiff(body.sessionId, body.path, wanted, deps?.home);

    return jsonOk({
      history,
      diff: diff ?? null,
    });
  });
};

export const handleDeleteSession = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);
    const target = body == null ? undefined : parseMutationBody(body);

    if (target == null) {
      return jsonError(BAD_REQUEST, 'A valid session target is required.');
    }

    await deleteSession(resolveEndpointRoots(deps), target, deps?.home);

    return jsonOk({ ok: true });
  });
};

export const handleDeleteProject = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);
    const target = body == null ? undefined : parseProjectMutationBody(body);

    if (target == null) {
      return jsonError(BAD_REQUEST, 'A valid project target is required.');
    }

    await deleteProject(resolveEndpointRoots(deps), target);

    return jsonOk({ ok: true });
  });
};

export const handleRenameSession = async (request: Request, deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);
    const target = body == null ? undefined : parseMutationBody(body);
    const title = body != null && 'title' in body && typeof body.title === 'string' ? body.title : undefined;

    if (target == null || title == null) {
      return jsonError(BAD_REQUEST, 'A valid session target and title are required.');
    }

    await renameSession(resolveEndpointRoots(deps), target, title);

    return jsonOk({ ok: true });
  });
};
