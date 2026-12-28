import { pathsFor } from '@services/agents/agentsService';
import { computeProjectStats } from '@services/stats/statsService';

import { RequestError } from '../apiHandler';

import {
  type EndpointDeps,
  isSessionsBody,
  resolveEndpointRoots,
} from './endpointDepsUtils';

import type {
  StatsResponse,
} from '../contracts';

export const handleProjectStats = async (body: object, deps?: EndpointDeps): Promise<StatsResponse> => {
  if (!isSessionsBody(body)) {
    throw new RequestError('A non-empty projectId is required.');
  }

  const roots = resolveEndpointRoots(deps);
  const stats = await computeProjectStats(pathsFor(roots, body.agent), body.projectId, body.agent);

  const response = { stats: stats ?? null };
  return response;
};
