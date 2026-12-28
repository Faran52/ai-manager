import { clamp } from 'es-toolkit';

import { appConfig } from '@config/appConfig';

// Thrown for a reason the reader can act on. Anything else is reported without its detail.
export class RequestError extends Error {
  public override readonly name = 'RequestError';
}

export const clampLimit = (limit: number | undefined): number => {
  const requested = limit ?? appConfig.pageSize;

  const floored = Math.floor(requested);
  return clamp(floored, 1, appConfig.maxPageSize);
};

export const clampOffset = (requested = 0): number => {
  const floored = Math.floor(requested);
  return Math.max(floored, 0);
};
