import { daysBefore, localDayOf } from '@lib/utils/dayUtils';
import { hasNumber } from '@lib/utils/jsonUtils';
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
  const today = localDayOf(Date.now());
  const since = hasNumber(body, 'days') && Number.isInteger(body.days) && body.days > 0
    ? daysBefore(today, body.days - 1)
    : undefined;
  const paths = pathsFor(roots, body.agent);
  const stats = await computeProjectStats(paths, body.projectId, body.agent, since);

  const response = { stats: stats ?? null };
  return response;
};
