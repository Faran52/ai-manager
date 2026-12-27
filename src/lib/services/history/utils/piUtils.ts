import { readFile, stat } from 'node:fs/promises';
import {
  basename,
  dirname,
  extname,
} from 'node:path';

import { appConfig } from '@config/appConfig';

import { maxOf, minOf } from '@utils/arrayUtils';
import {
  isJsonArray,
  isJsonObject,
  numberAt,
  objectAt,
  parseJsonContainer,
  textAt,
} from '@utils/jsonUtils';
import { humanPreview } from '@utils/titleUtils';

import { parseToolInput, splitUserText } from '../../session/utils/parserUtils';

import { conversationMessageCount, firstUserMessageText } from './outcomeUtils';
import { namedByFolder, projectsFromSessions } from './projectSummaryUtils';
import { listTree } from './treeUtils';

import type { AgentId } from '@config/agents';
import type { JsonObject, JsonValue } from '@utils/jsonUtils';
import type {
  AssistantBlock,
  HistoryEntry,
  ProjectSummary,
  ResultImage,
  SessionSummary,
  TokenUsage,
} from '../types';

interface PiSession {
  readonly entries: readonly HistoryEntry[];
  readonly id?: string | undefined;
  readonly cwd?: string | undefined;
  readonly title?: string | undefined;
}

// <bucket>/<session>.jsonl: a file any deeper is a subagent of the session above it.
const SESSION_DEPTH = 1;

const BLOB_REFERENCE = 'blob:';

const TOOL_NAMES = new Map([
  ['bash', 'Bash'],
  ['edit', 'Edit'],
  ['find', 'Glob'],
  ['glob', 'Glob'],
  ['grep', 'Grep'],
  ['read', 'Read'],
  ['web_search', 'WebSearch'],
  ['write', 'Write'],
]);

const FILE_TOOLS = new Set(['Edit', 'Read', 'Write']);

const EDIT_KEYS = new Map([
  ['newText', 'new_string'],
  ['oldText', 'old_string'],
  ['path', 'file_path'],
]);

const toolName = (recorded: string, input: JsonObject): string => {
  // oh-my-pi's edit carries one patch text rather than a file and two strings.
  return recorded === 'edit' && input.path == null ? recorded : TOOL_NAMES.get(recorded) ?? recorded;
};

const toolInput = (name: string, input: JsonObject): JsonObject => {
  if (name === 'Glob') {
    return {
      ...input,
      pattern: input.pattern ?? input.path ?? '',
    };
  }

  return FILE_TOOLS.has(name)
    ? Object.fromEntries(Object.entries(input).map(([key, value]) => {
        return [EDIT_KEYS.get(key) ?? key, value];
      }))
    : input;
};

const partsOf = (content: JsonValue | undefined): readonly JsonObject[] => {
  if (typeof content === 'string') {
    return [{
      type: 'text',
      text: content,
    }];
  }

  return isJsonArray(content) ? content.filter(isJsonObject) : [];
};

const textOf = (parts: readonly JsonObject[]): string => {
  return parts.flatMap((part) => {
    return part.type === 'text' ? textAt(part, 'text') ?? [] : [];
  }).join('\n');
};

const imagesOf = (parts: readonly JsonObject[]): readonly ResultImage[] => {
  return parts.flatMap((part) => {
    const data = textAt(part, 'data');

    return part.type !== 'image' || data == null || data.startsWith(BLOB_REFERENCE)
      ? []
      : [{
          data,
          mediaType: textAt(part, 'mimeType'),
        }];
  });
};

const assistantBlock = (part: JsonObject): readonly AssistantBlock[] => {
  const text = textAt(part, 'text');
  const thinking = textAt(part, 'thinking');
  const id = textAt(part, 'id');
  const recorded = textAt(part, 'name');

  if (part.type === 'text' && text != null) {
    return [{
      blockType: 'text',
      text,
    }];
  }

  if (part.type === 'thinking' && thinking != null) {
    return [{
      blockType: 'thinking',
      thinking,
    }];
  }

  if (part.type !== 'toolCall' || id == null || recorded == null) {
    return [];
  }

  const input = objectAt(part, 'arguments') ?? {};
  const name = toolName(recorded, input);

  return [{
    blockType: 'tool-use',
    call: {
      id,
      name,
      input: parseToolInput(name, toolInput(name, input)),
    },
  }];
};

const usageOf = (usage: JsonObject): TokenUsage => {
  return {
    inputTokens: numberAt(usage, 'input') ?? 0,
    outputTokens: numberAt(usage, 'output') ?? 0,
    cacheCreationTokens: numberAt(usage, 'cacheWrite') ?? 0,
    cacheReadTokens: numberAt(usage, 'cacheRead') ?? 0,
  };
};

const messageEntry = (line: JsonObject, uuid: string, timestamp: string): readonly HistoryEntry[] => {
  const message = objectAt(line, 'message') ?? {};
  const parts = partsOf(message.content);
  const turn = {
    uuid,
    timestamp,
    sidechain: false,
  };

  if (message.role === 'assistant') {
    const blocks = parts.flatMap(assistantBlock);
    const usage = objectAt(message, 'usage');

    return blocks.length === 0 && usage == null
      ? []
      : [{
          ...turn,
          kind: 'assistant',
          model: textAt(message, 'model'),
          stopReason: textAt(message, 'stopReason'),
          usage: usage == null ? undefined : usageOf(usage),
          costUsd: numberAt(objectAt(usage, 'cost'), 'total'),
          blocks,
        }];
  }

  const text = textOf(parts);
  const images = imagesOf(parts);

  if (message.role === 'toolResult') {
    return [{
      ...turn,
      kind: 'user',
      meta: true,
      text: '',
      outcomes: [{
        toolUseId: textAt(message, 'toolCallId') ?? uuid,
        status: message.isError === true ? 'error' : 'ok',
        text,
        images,
      }],
    }];
  }

  if (message.role !== 'user' || (text.length === 0 && images.length === 0)) {
    return [];
  }

  return [{
    ...turn,
    ...splitUserText(text),
    kind: 'user',
    images,
    outcomes: [],
  }];
};

const entriesOf = (line: JsonObject, index: number): readonly HistoryEntry[] => {
  const summary = textAt(line, 'summary');

  if (summary != null && (line.type === 'compaction' || line.type === 'branch_summary')) {
    return [{
      kind: 'summary',
      text: summary,
    }];
  }

  const timestamp = textAt(line, 'timestamp');

  return line.type === 'message' && timestamp != null
    ? messageEntry(line, textAt(line, 'id') ?? `entry-${String(index)}`, timestamp)
    : [];
};

const titleOf = (line: JsonObject): string | undefined => {
  if (line.type === 'session_info') {
    return textAt(line, 'name');
  }

  return line.type === 'session' || line.type === 'title' || line.type === 'title_change'
    ? textAt(line, 'title')
    : undefined;
};

export const parsePiSession = (content: string): PiSession => {
  const lines = content.split('\n').map(parseJsonContainer).filter(isJsonObject);
  const header = lines.find((line) => {
    return line.type === 'session';
  });

  return {
    entries: lines.flatMap(entriesOf),
    id: textAt(header, 'id'),
    cwd: textAt(header, 'cwd'),
    title: lines.map(titleOf).findLast((title) => {
      return title != null && title.length > 0;
    }),
  };
};

export const loadPiEntries = async (filePath: string): Promise<readonly HistoryEntry[] | undefined> => {
  try {
    return parsePiSession(await readFile(filePath, 'utf8')).entries;
  }
  catch {
    return undefined;
  }
};

const sessionSummary = async (agent: AgentId, filePath: string): Promise<readonly SessionSummary[]> => {
  try {
    const [content, facts] = await Promise.all([readFile(filePath, 'utf8'), stat(filePath)]);
    const session = parsePiSession(content);
    const stamps = session.entries.flatMap((entry) => {
      return entry.kind === 'summary' ? [] : [Date.parse(entry.timestamp)];
    }).filter(Number.isFinite);

    if (stamps.length === 0) {
      return [];
    }

    const id = session.id ?? basename(filePath, '.jsonl');
    const preview = firstUserMessageText(session.entries);

    return [{
      agent,
      actualSessionId: id,
      id,
      filePath,
      projectId: basename(dirname(filePath)),
      title: session.title,
      preview: preview == null ? undefined : humanPreview(preview, appConfig.previewLength),
      messageCount: conversationMessageCount(session.entries),
      firstTimestampMs: minOf(stamps, Number),
      lastTimestampMs: maxOf(stamps, Number),
      modifiedMs: facts.mtimeMs,
      sizeBytes: facts.size,
      cwd: session.cwd,
    }];
  }
  catch {
    return [];
  }
};

export const listPiSessions = async (
  agent: AgentId,
  roots: readonly string[],
  projectId?: string,
): Promise<readonly SessionSummary[]> => {
  const files = (await Promise.all(roots.map((root) => {
    return listTree(root, SESSION_DEPTH);
  }))).flat().filter((filePath) => {
    return extname(filePath) === '.jsonl'
      && (projectId == null || basename(dirname(filePath)) === projectId);
  });
  const sessions = (await Promise.all(files.map((filePath) => {
    return sessionSummary(agent, filePath);
  }))).flat();

  return sessions.sort((left, right) => {
    return right.lastTimestampMs - left.lastTimestampMs;
  });
};

export const listPiProjects = async (
  agent: AgentId,
  roots: readonly string[],
): Promise<readonly ProjectSummary[]> => {
  return projectsFromSessions(agent, await listPiSessions(agent, roots), (id, members) => {
    return namedByFolder(id)(id, members);
  });
};
