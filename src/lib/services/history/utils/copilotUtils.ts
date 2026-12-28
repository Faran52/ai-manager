import { readdir, readFile } from 'node:fs/promises';
import {
  basename,
  dirname,
  join,
} from 'node:path';
import { fileURLToPath } from 'node:url';

import { appConfig } from '@config/appConfig';

import {
  isJsonObject,
  type JsonObject,
  parseJsonContainer,
} from '@utils/jsonUtils';
import { humanPreview } from '@utils/titleUtils';

import { splitUserText } from '../../session/utils/userTextUtils';
import {
  COPILOT_CACHED_SESSIONS,
  COPILOT_CHAT_SESSIONS_DIR,
  COPILOT_WORKSPACE_DEPTH,
} from '../constants';

import { replayJournal, type RequestDraft } from './copilotReplayUtils';
import { chatTextIn, invocationOf } from './copilotToolUtils';
import { type FileFacts, fileFactsStore } from './fileFactsUtils';
import { conversationMessageCount, firstUserMessageText } from './outcomeUtils';
import { namedByFolder, projectsFromSessions } from './projectSummaryUtils';

import type { AgentId } from '@config/agents';
import type {
  AssistantBlock,
  HistoryEntry,
  ProjectSummary,
  SessionSummary,
  TokenUsage,
  ToolOutcome,
  ToolParts,
} from '../types';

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
