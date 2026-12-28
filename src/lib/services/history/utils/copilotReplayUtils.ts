import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  type JsonValue,
  parseJsonContainer,
  textAt,
  valueAt,
} from '@utils/jsonUtils';

import { COPILOT_REQUESTS_KEY, COPILOT_RESPONSE_KEY } from '../constants';

interface ReplayState {
  readonly requests: RequestDraft[];
  sessionId: string | undefined;
  title: string | undefined;
}

export interface RequestDraft {
  completionTokens?: number;
  copilotCredits?: number;
  elapsedMs?: number;
  messageText: string | undefined;
  modelId: string | undefined;
  promptTokens?: number;
  requestId: string | undefined;
  readonly responseItems: JsonObject[];
  responseTimestamp?: number;
  resolvedModel: string | undefined;
  timestamp?: number;
}

export const plainString = (value: JsonValue | undefined): string | undefined => {
  return typeof value === 'string' ? value : undefined;
};

const finiteNumber = (value: JsonValue | undefined): number | undefined => {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

export const valuesIn = (source: JsonValue | undefined, key: string): readonly JsonValue[] => {
  const value = valueAt(source, key);

  return isJsonArray(value) ? value : [];
};

const absorbRequestField = (draft: RequestDraft, key: string, value: JsonValue): void => {
  switch (key) {
    case 'completionTokens': {
      const tokens = finiteNumber(value);

      if (tokens != null) {
        draft.completionTokens = tokens;
      }

      break;
    }

    case 'copilotCredits': {
      const credits = finiteNumber(value);

      if (credits != null) {
        draft.copilotCredits = credits;
      }

      break;
    }

    case 'elapsedMs': {
      const elapsed = finiteNumber(value);

      if (elapsed != null) {
        draft.elapsedMs = elapsed;
      }

      break;
    }

    case 'promptTokens': {
      const tokens = finiteNumber(value);

      if (tokens != null) {
        draft.promptTokens = tokens;
      }

      break;
    }

    case 'modelId':
      draft.modelId = plainString(value) ?? draft.modelId;
      break;
    case 'requestId':
      draft.requestId = plainString(value) ?? draft.requestId;
      break;

    case 'responseTimestamp': {
      const stamp = finiteNumber(value);

      if (stamp != null) {
        draft.responseTimestamp = stamp;
      }

      break;
    }

    case 'timestamp': {
      const stamp = finiteNumber(value);

      if (stamp != null) {
        draft.timestamp = stamp;
      }

      break;
    }

    case 'message': {
      const text = plainString(valueAt(value, 'text'));

      if (text != null) {
        draft.messageText = text;
      }

      break;
    }

    case 'result': {
      const source = valueAt(value, 'metadata');
      draft.resolvedModel = textAt(source, 'resolvedModel') ?? draft.resolvedModel;
      break;
    }

    default:
      break;
  }
};

const addDraft = (state: ReplayState, record: JsonObject): void => {
  const draft: RequestDraft = {
    messageText: undefined,
    modelId: undefined,
    requestId: undefined,
    resolvedModel: undefined,
    responseItems: [],
  };

  state.requests.push(draft);

  for (const [key, value] of Object.entries(record)) {
    if (key === COPILOT_RESPONSE_KEY && isJsonArray(value)) {
      for (const item of value) {
        if (isJsonObject(item)) {
          draft.responseItems.push(item);
        }
      }

      continue;
    }

    absorbRequestField(draft, key, value);
  }
};

const indexKeyOf = (value: JsonValue | undefined): number | undefined => {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined;
};

const appendResponses = (draft: RequestDraft, value: JsonValue): void => {
  if (!isJsonArray(value)) {
    return;
  }

  for (const item of value) {
    if (isJsonObject(item)) {
      draft.responseItems.push(item);
    }
  }
};

// A request field sits at [requests, index, field].
const FIELD_PATH_LENGTH = 3;

const applySetPatch = (state: ReplayState, keys: readonly JsonValue[], value: JsonValue): void => {
  if (keys[0] !== COPILOT_REQUESTS_KEY || keys.length !== FIELD_PATH_LENGTH) {
    return;
  }

  const index = indexKeyOf(keys[1]);
  const field = plainString(keys[2]);

  const draft = index == null ? undefined : state.requests[index];

  if (draft == null || field == null) {
    return;
  }

  absorbRequestField(draft, field, value);
};

const appendDrafts = (state: ReplayState, value: JsonValue): void => {
  if (!isJsonArray(value)) {
    return;
  }

  for (const record of value) {
    if (isJsonObject(record)) {
      addDraft(state, record);
    }
  }
};

const applyAppendPatch = (state: ReplayState, keys: readonly JsonValue[], value: JsonValue): void => {
  if (keys[0] !== COPILOT_REQUESTS_KEY) {
    return;
  }

  if (keys.length === 1) {
    appendDrafts(state, value);

    return;
  }

  if (keys.length !== FIELD_PATH_LENGTH || keys[2] !== COPILOT_RESPONSE_KEY) {
    return;
  }

  const index = indexKeyOf(keys[1]);
  const draft = index == null ? undefined : state.requests[index];

  if (draft != null) {
    appendResponses(draft, value);
  }
};

const applyPatch = (state: ReplayState, patch: JsonObject): void => {
  const keys = patch.k;

  if (!isJsonArray(keys) || !(patch.kind === 1 || patch.kind === 2)) {
    return;
  }

  if (patch.kind === 1) {
    applySetPatch(state, keys, patch.v ?? null);

    return;
  }

  applyAppendPatch(state, keys, patch.v ?? []);
};

const applySnapshot = (state: ReplayState, record: JsonObject): void => {
  const sessionId = textAt(record, 'sessionId');
  const title = textAt(record, 'customTitle');

  if (sessionId != null) {
    state.sessionId = sessionId;
  }

  if (title != null) {
    state.title = title;
  }

  for (const request of valuesIn(record, COPILOT_REQUESTS_KEY)) {
    if (isJsonObject(request)) {
      addDraft(state, request);
    }
  }
};

export const replayJournal = (content: string): ReplayState | undefined => {
  const state: ReplayState = {
    requests: [],
    sessionId: undefined,
    title: undefined,
  };
  let established = false;

  for (const line of content.split('\n')) {
    const parsed = parseJsonContainer(line);

    if (!isJsonObject(parsed)) {
      continue;
    }

    if (parsed.kind === 0) {
      const snapshot = parsed.v;

      if (!isJsonObject(snapshot)) {
        continue;
      }

      state.requests.length = 0;
      applySnapshot(state, snapshot);
      established = true;

      continue;
    }

    if (established) {
      applyPatch(state, parsed);
    }
  }

  return established ? state : undefined;
};
