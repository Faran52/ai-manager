import { readStorageReport, reclaimStorage } from '@services/storage/storageService';

import {
  jsonError,
  jsonOk,
  readJsonObject,
  withJsonErrors,
} from '../apiHandler';
import { BAD_REQUEST } from '../constants';

import type { ReclaimBody } from '../contracts';
import type { EndpointDeps } from './endpointDepsUtils';

const isReclaimBody = (body: object): body is ReclaimBody => {
  return 'paths' in body
    && Array.isArray(body.paths)
    && body.paths.length > 0
    && body.paths
      .every((path) => {
        return typeof path === 'string' && path.length > 0;
      });
};

export const handleStorageReport = (deps?: EndpointDeps): Promise<Response> => {
  return withJsonErrors(async () => {
    const value = deps?.home == null
      ? { env: process.env }
      : {
          env: process.env,
          home: deps.home,
        };
    const storageReport = await readStorageReport(value);
    return jsonOk(storageReport);
  });
};

export const handleReclaimStorage = async (
  request: Request,
  deps?: EndpointDeps,
): Promise<Response> => {
  return withJsonErrors(async () => {
    const body = await readJsonObject(request);

    if (body == null || !isReclaimBody(body)) {
      return jsonError(BAD_REQUEST, 'At least one path is required.');
    }

    const value = deps?.home == null
      ? { env: process.env }
      : {
          env: process.env,
          home: deps.home,
        };
    const storage = await reclaimStorage(body.paths, value);
    return jsonOk({
      result: storage,
    });
  });
};
