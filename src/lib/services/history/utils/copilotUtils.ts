import { readdir, readFile } from 'node:fs/promises';
import {
  basename,
  dirname,
  join,
} from 'node:path';
import { fileURLToPath } from 'node:url';

import { appConfig } from '@config/appConfig';

import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  type JsonValue,
  parseJsonContainer,
  textAt,
  valueAt,
} from '@utils/jsonUtils';
import { humanPreview } from '@utils/titleUtils';

import { parseToolInput, splitUserText } from '../../session/utils/parserUtils';
import {
  COPILOT_BACKTICK_PATTERN,
  COPILOT_CACHED_SESSIONS,
  COPILOT_CHAT_SESSIONS_DIR,
  COPILOT_FILE_URL_PREFIX,
  COPILOT_INCLUDE_PATTERN,
  COPILOT_LINK_PATTERN,
  COPILOT_REQUESTS_KEY,
  COPILOT_RESPONSE_KEY,
  COPILOT_TOOL_NAMES,
  COPILOT_TRAILING_PUNCTUATION,
  COPILOT_URL_PATTERN,
  COPILOT_WORKSPACE_DEPTH,
} from '../constants';

import { type FileFacts, fileFactsStore } from './fileFactsUtils';
import { conversationMessageCount, firstUserMessageText } from './outcomeUtils';
import { namedByFolder, projectsFromSessions } from './projectSummaryUtils';

import type { AgentId } from '@config/agents';
import type {
  AssistantBlock,
  HistoryEntry,
  ProjectSummary,
  SessionSummary,
  TodoItem,
  TokenUsage,
  ToolCall,
  ToolOutcome,
  ToolParts,
} from '../types';
import type { RawToolInput } from './claudeRawUtils';

interface ToolInvocationParts {
  readonly call: ToolCall;
  readonly outcome: ToolOutcome;
}

interface RequestEntries {
  readonly entries: readonly HistoryEntry[];
  readonly firstMs: number;
  readonly lastMs: number;
}

interface ParsedCopilotHistory {
  readonly entries: readonly HistoryEntry[];
  readonly firstTimestampMs: number;
  readonly lastTimestampMs: number;
  readonly preview: string | undefined;
  readonly sessionId: string;
  readonly title: string | undefined;
}

// What a listing needs to know about a session file. The turns themselves are
// deliberately absent: they are the large part, and only the viewer reads them.
interface CopilotSessionFacts {
  readonly sessionId: string;
  readonly preview: string | undefined;
  readonly title: string | undefined;
  readonly messageCount: number;
  readonly firstTimestampMs: number;
  readonly lastTimestampMs: number;
}

interface CopilotFileSession extends CopilotSessionFacts, FileFacts {
  readonly filePath: string;
}

interface ReplayState {
  readonly requests: RequestDraft[];
  sessionId: string | undefined;
  title: string | undefined;
}

interface RequestDraft {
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

const plainString = (value: JsonValue | undefined): string | undefined => {
  return typeof value === 'string' ? value : undefined;
};

const finiteNumber = (value: JsonValue | undefined): number | undefined => {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
};

const valuesIn = (source: JsonValue | undefined, key: string): readonly JsonValue[] => {
  const value = valueAt(source, key);

  return isJsonArray(value) ? value : [];
};

// Chat markdown stores targets either inline or inside a `{value}` part record.
const chatText = (part: JsonValue | undefined): string => {
  if (typeof part === 'string') {
    return part;
  }

  const inner = valueAt(part, 'value');

  return typeof inner === 'string' ? inner : '';
};

const chatTextIn = (item: JsonObject, key: string): string => {
  return chatText(item[key]);
};

const firstNonEmpty = (values: readonly string[]): string | undefined => {
  return values
    .find((value) => {
      return value.length > 0;
    });
};

const backtickGroup = (text: string, position: number): string | undefined => {
  const items = [...text.matchAll(COPILOT_BACKTICK_PATTERN)];
  return items[position]?.[1];
};

const safeDecode = (raw: string): string | undefined => {
  try {
    return decodeURIComponent(raw);
  }
  catch {
    return undefined;
  }
};

const filePathCandidate = (href: string): string | undefined => {
  const stem = safeDecode(href) ?? href;

  if (!stem.startsWith(COPILOT_FILE_URL_PREFIX)) {
    return stem.length > 0 ? stem : undefined;
  }

  try {
    return fileURLToPath(stem);
  }
  catch {
    return undefined;
  }
};

const decodedLinkTarget = (text: string): string | undefined => {
  const href = COPILOT_LINK_PATTERN.exec(text)?.[1];

  if (href == null) {
    return undefined;
  }

  const hashIndex = href.indexOf('#');

  return filePathCandidate(hashIndex < 0 ? href : href.slice(0, hashIndex));
};

const fileFromMessages = (...candidates: readonly string[]): string | undefined => {
  return candidates
    .map((candidate) => {
      return decodedLinkTarget(candidate);
    })
    .find((target) => {
      return target != null && target.length > 0;
    });
};

// Scanning backwards keeps this linear, a trailing `[...]+$` regex backtracks.
const withoutTrailingPunctuation = (value: string): string => {
  let end = value.length;

  let lastChar = value.slice(-1);

  while (COPILOT_TRAILING_PUNCTUATION.has(lastChar)) {
    end -= 1;
    lastChar = value.charAt(end - 1);
  }

  return value.slice(0, end);
};

const webUrl = (text: string): string | undefined => {
  const matched = COPILOT_URL_PATTERN.exec(text)?.[0];
  const found = matched == null ? undefined : withoutTrailingPunctuation(matched);

  return found != null && found.length > 0 ? found : undefined;
};

const humanToolName = (toolId: string): string => {
  const spaced = toolId
    .replace(/^copilot_/u, '')
    .replaceAll('_', ' ');
  const capitalized = `${spaced
    .charAt(0)
    .toUpperCase()}${spaced.slice(1)}`;

  return capitalized.trim().length > 0 ? capitalized : 'Tool';
};

const callName = (toolId: string | undefined): string => {
  if (toolId == null) {
    return 'Tool';
  }

  return COPILOT_TOOL_NAMES.get(toolId) ?? humanToolName(toolId);
};

const terminalCommand = (item: JsonObject): string => {
  const data = valueAt(item, 'toolSpecificData');
  const commandLine = valueAt(data, 'commandLine');

  return firstNonEmpty([
    textAt(commandLine, 'original') ?? '',
    textAt(commandLine, 'toolEdited') ?? '',
    textAt(commandLine, 'forDisplay') ?? '',
  ]) ?? '';
};

const todoItems = (item: JsonObject): readonly TodoItem[] => {
  const source = valueAt(item, 'toolSpecificData');
  return valuesIn(source, 'todoList')
    .flatMap((record) => {
      const content = textAt(record, 'title') ?? textAt(record, 'id');

      const pair = content == null
        ? []
        : [{
            content,
            status: textAt(record, 'status') ?? 'pending',
          }];
      return pair;
    });
};

const fetchUrl = (item: JsonObject): string => {
  const referenced = valuesIn(item, 'resultDetails')[0];

  const text = chatTextIn(item, 'invocationMessage');
  const textIn = chatTextIn(item, 'pastTenseMessage');
  return firstNonEmpty([
    webUrl(text) ?? '',
    webUrl(textIn) ?? '',
    textAt(referenced, 'external') ?? '',
    textAt(referenced, 'path') ?? '',
  ]) ?? '';
};

const rawInputFor = (toolId: string, item: JsonObject): RawToolInput => {
  const invocation = chatTextIn(item, 'invocationMessage');
  const pastTense = chatTextIn(item, 'pastTenseMessage');

  switch (toolId) {
    case 'copilot_readFile':

    case 'copilot_replaceString': {
      const filePath = fileFromMessages(invocation, pastTense);

      const rawToolInput: RawToolInput = filePath == null ? {} : { file_path: filePath };
      return rawToolInput;
    }

    case 'copilot_multiReplaceString':
      return {};

    case 'run_in_terminal': {
      const rawToolInput: RawToolInput = { command: terminalCommand(item) };
      return rawToolInput;
    }

    case 'copilot_findTextInFiles': {
      const include = COPILOT_INCLUDE_PATTERN.exec(invocation)?.[1]
        ?? backtickGroup(invocation, 1)
        ?? backtickGroup(pastTense, 1);
      const pattern = backtickGroup(invocation, 0) ?? '';

      const rawToolInput: RawToolInput = include == null
        ? { pattern }
        : {
            pattern,
            path: include,
          };
      return rawToolInput;
    }

    case 'copilot_findFiles': {
      const include = backtickGroup(invocation, 1);
      const pattern = backtickGroup(invocation, 0) ?? '';

      const rawToolInput: RawToolInput = include == null
        ? { pattern }
        : {
            pattern,
            path: include,
          };
      return rawToolInput;
    }

    case 'copilot_fetchWebPage':

    case 'vscode_fetchWebPage_internal': {
      const rawToolInput: RawToolInput = { url: fetchUrl(item) };
      return rawToolInput;
    }

    case 'manage_todo_list': {
      const rawToolInput: RawToolInput = { todos: todoItems(item) };
      return rawToolInput;
    }

    default: {
      const description = firstNonEmpty([pastTense, invocation]);

      const rawToolInput: RawToolInput = description == null ? {} : { description };
      return rawToolInput;
    }
  }
};

const invocationOf = (item: JsonObject, fallbackId: string): ToolInvocationParts => {
  const toolId = plainString(item.toolId);
  const name = callName(toolId);
  const pastTense = chatTextIn(item, 'pastTenseMessage');
  const invocation = chatTextIn(item, 'invocationMessage');
  const summary = firstNonEmpty([pastTense, invocation]);
  const extractedPath = fileFromMessages(invocation, pastTense);

  const rawInput = rawInputFor(toolId ?? '', item);
  const toolInvocationParts: ToolInvocationParts = {
    call: {
      id: plainString(item.toolCallId) ?? fallbackId,
      name,
      input: parseToolInput(name, rawInput),
    },
    outcome: {
      toolUseId: plainString(item.toolCallId) ?? fallbackId,
      // isComplete is the only signal Copilot records, so its absence is
      // unfinished rather than failed.
      status: item.isComplete === true ? 'ok' : 'interrupted',
      ...(summary == null ? {} : { text: summary }),
      images: [],
      ...(extractedPath == null ? {} : { filePath: extractedPath }),
    },
  };
  return toolInvocationParts;
};

const turnBlocks = (
  items: readonly JsonObject[],
  idPrefix: string,
): ToolParts => {
  const blocks: AssistantBlock[] = [];
  const outcomes: ToolOutcome[] = [];
  let prose = '';
  let thought = '';

  const flushProse = (): void => {
    if (prose.trim().length > 0) {
      blocks.push({
        blockType: 'text',
        text: prose,
      });
    }

    prose = '';
  };

  const flushThought = (): void => {
    if (thought.trim().length > 0) {
      blocks.push({
        blockType: 'thinking',
        thinking: thought,
      });
    }

    thought = '';
  };

  const absorbThought = (value: string): void => {
    if (value.length === 0) {
      return;
    }

    if (thought.length > 0 && !value.startsWith(thought) && !thought.startsWith(value)) {
      thought = `${thought}\n\n${value}`;

      return;
    }

    thought = value.length > thought.length ? value : thought;
  };

  for (const item of items) {
    if (item.kind === 'thinking') {
      flushProse();
      absorbThought(chatTextIn(item, 'value'));

      continue;
    }

    if (typeof item.kind !== 'string') {
      flushThought();
      prose += chatTextIn(item, 'value');

      continue;
    }

    flushProse();
    flushThought();

    if (item.kind !== 'toolInvocationSerialized') {
      continue;
    }

    const { call, outcome } = invocationOf(item, `${idPrefix}-${String(blocks.length)}`);

    blocks.push({
      blockType: 'tool-use',
      call,
    });

    outcomes.push(outcome);
  }

  flushProse();
  flushThought();

  const toolParts: ToolParts = {
    blocks,
    outcomes,
  };
  return toolParts;
};

const usageOf = (draft: RequestDraft): TokenUsage | undefined => {
  if (draft.promptTokens == null && draft.completionTokens == null) {
    return undefined;
  }

  const tokenUsage: TokenUsage | undefined = {
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    inputTokens: draft.promptTokens ?? 0,
    outputTokens: draft.completionTokens ?? 0,
  };
  return tokenUsage;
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

const replayJournal = (content: string): ReplayState | undefined => {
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

const entriesFromRequests = (
  requests: readonly RequestDraft[],
): RequestEntries => {
  const entries: HistoryEntry[] = [];
  let firstMs = Number.POSITIVE_INFINITY;
  let lastMs = 0;

  for (const [index, draft] of requests.entries()) {
    const uuid = draft.requestId ?? `request-${String(index)}`;
    const stamp = draft.timestamp ?? 0;
    const responseStamp = draft.responseTimestamp ?? stamp;

    firstMs = Math.min(firstMs, stamp, responseStamp);
    lastMs = Math.max(lastMs, stamp, responseStamp);

    if (draft.messageText != null) {
      const splitText = splitUserText(draft.messageText);

      entries.push({
        kind: 'user',
        uuid,
        timestamp: new Date(stamp).toISOString(),
        sidechain: false,
        meta: splitText.meta,
        text: splitText.text,
        ...(splitText.injectedText == null ? {} : { injectedText: splitText.injectedText }),
        outcomes: [],
      });
    }

    const { blocks, outcomes } = turnBlocks(draft.responseItems, uuid);

    entries.push({
      kind: 'assistant',
      uuid,
      timestamp: new Date(responseStamp).toISOString(),
      sidechain: false,
      model: draft.modelId ?? draft.resolvedModel,
      usage: usageOf(draft),
      costUsd: draft.copilotCredits,
      durationMs: draft.elapsedMs,
      blocks,
    });

    if (outcomes.length > 0) {
      entries.push({
        kind: 'user',
        uuid: `${uuid}-outcomes`,
        timestamp: new Date(stamp).toISOString(),
        sidechain: false,
        meta: true,
        text: '',
        outcomes,
      });
    }
  }

  const requestEntries: RequestEntries = {
    entries,
    firstMs: Number.isFinite(firstMs) ? firstMs : 0,
    lastMs,
  };
  return requestEntries;
};

export const parseCopilotHistory = (content: string): ParsedCopilotHistory | undefined => {
  const state = replayJournal(content);

  if (state == null) {
    return undefined;
  }

  const built = entriesFromRequests(state.requests);
  const previewText = firstUserMessageText(built.entries);

  const parsedCopilotHistory: ParsedCopilotHistory | undefined = {
    entries: built.entries,
    firstTimestampMs: built.firstMs,
    lastTimestampMs: built.lastMs,
    preview: previewText == null ? undefined : humanPreview(previewText, appConfig.previewLength),
    sessionId: state.sessionId ?? '',
    title: state.title,
  };
  return parsedCopilotHistory;
};

const sessionFiles = async (root: string): Promise<readonly string[]> => {
  try {
    const dirents = await readdir(root, {
      recursive: true,
      withFileTypes: true,
    });

    return dirents
      .flatMap((dirent) => {
        if (!dirent.isFile() || !dirent.name.endsWith('.jsonl')) {
          return [];
        }

        const filePath = join(dirent.parentPath, dirent.name);

        const filePathDirname = dirname(filePath);
        const pair = basename(filePathDirname) === COPILOT_CHAT_SESSIONS_DIR ? [filePath] : [];
        return pair;
      });
  }
  catch {
    return [];
  }
};

const copilotFacts = fileFactsStore<CopilotSessionFacts | undefined>(COPILOT_CACHED_SESSIONS);

const fileSession = async (filePath: string): Promise<CopilotFileSession | undefined> => {
  const facts = await copilotFacts(filePath, (content) => {
    const parsed = parseCopilotHistory(content);

    const value = parsed == null || parsed.entries.length === 0
      ? undefined
      : {
          sessionId: parsed.sessionId,
          preview: parsed.preview,
          title: parsed.title,
          messageCount: conversationMessageCount(parsed.entries),
          firstTimestampMs: parsed.firstTimestampMs,
          lastTimestampMs: parsed.lastTimestampMs,
        };
    return value;
  });

  const copilotFileSession: CopilotFileSession | undefined = facts?.sessionId == null
    ? undefined
    : {
        ...facts,
        sessionId: facts.sessionId,
        filePath,
      };
  return copilotFileSession;
};

// VS Code keys chat storage by an opaque hash; the real folder lives in a record above it.
const workspaceRecordFolder = async (dir: string): Promise<string | undefined> => {
  try {
    const file = await readFile(join(dir, 'workspace.json'), 'utf8');
    const record = parseJsonContainer(file);
    const folder = isJsonObject(record) ? record.folder : undefined;

    return typeof folder === 'string' ? fileURLToPath(folder) : undefined;
  }
  catch {
    return undefined;
  }
};

const workspaceFolderFor = async (filePath: string): Promise<string | undefined> => {
  let dir = dirname(filePath);

  for (let level = 0; level < COPILOT_WORKSPACE_DEPTH; level += 1) {
    const folder = await workspaceRecordFolder(dir);

    if (folder != null) {
      return folder;
    }

    dir = dirname(dir);
  }

  return undefined;
};

export const listCopilotSessions = async (
  agent: AgentId,
  roots: readonly string[],
  projectId?: string,
): Promise<readonly SessionSummary[]> => {
  const summaries = await Promise.all(roots
    .map(async (root) => {
      const files = (await sessionFiles(root));
      const scanned = await Promise.all(files.map(fileSession));

      const mapped = scanned
        .map(async (session) => {
          if (session == null) {
            return [];
          }

          const folder = await workspaceFolderFor(session.filePath);

          const pair = [{
            agent,
            actualSessionId: session.sessionId.length > 0
              ? session.sessionId
              : basename(session.filePath, '.jsonl'),
            id: session.filePath,
            filePath: session.filePath,
            projectId: folder ?? 'unknown',
            preview: session.preview,
            title: session.title,
            messageCount: session.messageCount,
            firstTimestampMs: session.firstTimestampMs,
            lastTimestampMs: Math.max(session.lastTimestampMs, session.modifiedMs),
            modifiedMs: session.modifiedMs,
            sizeBytes: session.sizeBytes,
            cwd: folder,
          } satisfies SessionSummary];
          return pair;
        });
      return Promise.all(mapped);
    }));

  const inProject = summaries
    .flat(2)
    .filter((summary) => {
      return projectId == null || summary.projectId === projectId;
    });

  return inProject
    .sort((left, right) => {
      return right.lastTimestampMs - left.lastTimestampMs;
    });
};

export const listCopilotProjects = async (
  agent: AgentId,
  roots: readonly string[],
): Promise<readonly ProjectSummary[]> => {
  const copilotSessions = await listCopilotSessions(agent, roots);
  const describe = namedByFolder('Unknown project');
  return projectsFromSessions(agent, copilotSessions, describe);
};

export const loadCopilotEntries = async (filePath: string): Promise<readonly HistoryEntry[] | undefined> => {
  try {
    const file = await readFile(filePath, 'utf8');
    return parseCopilotHistory(file)?.entries;
  }
  catch {
    return undefined;
  }
};
