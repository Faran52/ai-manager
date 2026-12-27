import { clamp } from 'es-toolkit';

import { appConfig } from '@config/appConfig';

import { SERVER_ERROR } from './constants';

const JSON_HEADERS = { 'content-type': 'application/json' };

export const jsonOk = (payload: object): Response => {
  const json = JSON.stringify(payload);
  return new Response(json, {
    status: 200,
    headers: JSON_HEADERS,
  });
};

export const jsonError = (status: number, message: string): Response => {
  const json = JSON.stringify({ error: message });
  return new Response(json, {
    status,
    headers: JSON_HEADERS,
  });
};

export const readJsonObject = async (request: Request): Promise<object | undefined> => {
  let text = '';

  try {
    text = await request.text();
  }
  catch {
    return undefined;
  }

  if (text.length === 0) {
    return undefined;
  }

  try {
    const parsed: unknown = JSON.parse(text);

    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed;
    }

    return undefined;
  }
  catch {
    return undefined;
  }
};

export const clampLimit = (limit: number | undefined): number => {
  const requested = limit ?? appConfig.pageSize;

  const floored = Math.floor(requested);
  return clamp(floored, 1, appConfig.maxPageSize);
};

export const clampOffset = (requested = 0): number => {
  const floored = Math.floor(requested);
  return Math.max(floored, 0);
};

export const withJsonErrors = async (
  handler: () => Promise<Response>,
): Promise<Response> => {
  try {
    return await handler();
  }
  catch (cause) {
    console.error('unhandled api error:', cause);

    return jsonError(SERVER_ERROR, 'Unexpected server error.');
  }
};
