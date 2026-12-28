import { readStorageReport, reclaimStorage } from '@services/storage/storageService';

import { RequestError } from '../apiHandler';

import type {
  ReclaimBody,
  ReclaimResponse,
  StorageResponse,
} from '../contracts';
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

export const handleStorageReport = async (_body: object, deps?: EndpointDeps): Promise<StorageResponse> => {
  const value = deps?.home == null
    ? { env: process.env }
    : {
        env: process.env,
        home: deps.home,
      };
  const storageReport = await readStorageReport(value);
  return storageReport;
};

export const handleReclaimStorage = async (body: object, deps?: EndpointDeps): Promise<ReclaimResponse> => {
  if (!isReclaimBody(body)) {
    throw new RequestError('At least one path is required.');
  }

  const value = deps?.home == null
    ? { env: process.env }
    : {
        env: process.env,
        home: deps.home,
      };
  const storage = await reclaimStorage(body.paths, value);
  const response = {
    result: storage,
  };
  return response;
};
