import { readFile, stat } from 'node:fs/promises';
import {
  basename,
  dirname,
  extname,
  join,
} from 'node:path';

import { appConfig } from '@config/appConfig';

import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  type JsonValue,
  objectAt,
  parseJsonContainer,
  textAt,
} from '@utils/jsonUtils';
import { humanPreview } from '@utils/titleUtils';

import { parseToolInput } from '../../session/utils/toolInputUtils';
import { splitUserText } from '../../session/utils/userTextUtils';

import { conversationMessageCount, firstUserMessageText } from './outcomeUtils';
import { listTree } from './treeUtils';

import type {
  AssistantBlock,
  HistoryEntry,
  SessionSummary,
} from '../types';

const TRANSCRIPTS = 'agent-transcripts';

const TRANSCRIPT_DEPTH = 3;

const TOOL_NAMES = new Map([['Shell', 'Bash']]);

const INPUT_KEYS = new Map([
  ['contents', 'content'],
  ['path', 'file_path'],
]);

const USER_QUERY_TAG = /<\/?user_query>/gu;

const toolInput = (input: JsonObject | undefined): JsonObject => {
  const mapped = Object.entries(input ?? {})
    .map(([key, value]) => {
      const pair: [string, JsonValue] = [INPUT_KEYS.get(key) ?? key, value];
      return pair;
    });
  return Object.fromEntries(mapped);
};

const assistantBlock = (part: JsonObject, id: string): readonly AssistantBlock[] => {
  const text = textAt(part, 'text');

  if (part.type === 'text' && text != null) {
    const assistantBlocks: readonly AssistantBlock[] = [{
      blockType: 'text',
      text,
    }];
    return assistantBlocks;
  }

  const recorded = textAt(part, 'name');

  if (part.type !== 'tool_use' || recorded == null) {
    return [];
  }

  const name = TOOL_NAMES.get(recorded) ?? recorded;

  const input = toolInput(objectAt(part, 'input'));
  const blocks: readonly AssistantBlock[] = [{
    blockType: 'tool-use',
    call: {
      id,
      name,
      input: parseToolInput(name, input),
    },
  }];
  return blocks;
};

const entryFrom = (line: JsonValue, index: number, timestamp: string): readonly HistoryEntry[] => {
  const content = objectAt(line, 'message')?.content;
  const parts = isJsonArray(content) ? content.filter(isJsonObject) : [];
  const turn = {
    uuid: `entry-${String(index)}`,
    timestamp,
    sidechain: false,
  };

  if (textAt(line, 'role') === 'assistant') {
    const blocks = parts
      .flatMap((part, position) => {
        return assistantBlock(part, `${turn.uuid}-${String(position)}`);
      });

    const historyEntries: readonly HistoryEntry[] = blocks.length === 0
      ? []
      : [{
          ...turn,
          kind: 'assistant',
          blocks,
        }];
    return historyEntries;
  }

  const text = parts
    .flatMap((part) => {
      return textAt(part, 'text') ?? [];
    })
    .join('\n')
    .trim();

  if (textAt(line, 'role') !== 'user' || text.length === 0) {
    return [];
  }

  const trimmed = text
    .replaceAll(USER_QUERY_TAG, '')
    .trim();
  const entries: readonly HistoryEntry[] = [{
    ...turn,
    ...splitUserText(trimmed),
    kind: 'user',
    outcomes: [],
  }];
  return entries;
};

export const parseCursorTranscript = (content: string, timestampMs: number): readonly HistoryEntry[] => {
  const timestamp = new Date(timestampMs).toISOString();

  return content
    .split('\n')
    .flatMap((line, index) => {
      const jsonContainer = parseJsonContainer(line);
      return entryFrom(jsonContainer, index, timestamp);
    });
};

export const loadCursorTranscript = async (
  filePath: string,
): Promise<readonly HistoryEntry[] | undefined> => {
  try {
    const [content, facts] = await Promise.all([readFile(filePath, 'utf8'), stat(filePath)]);

    return parseCursorTranscript(content, facts.mtimeMs);
  }
  catch {
    return undefined;
  }
};

// Each transcript is <project>/agent-transcripts/<id>/<id>.jsonl.
const isTranscript = (filePath: string): boolean => {
  const folder = dirname(filePath);
  const parent = dirname(folder);

  return extname(filePath) === '.jsonl'
    && basename(filePath, '.jsonl') === basename(folder)
    && basename(parent) === TRANSCRIPTS;
};

const transcriptSummary = async (filePath: string): Promise<readonly SessionSummary[]> => {
  const entries = await loadCursorTranscript(filePath);

  if (entries == null || entries.length === 0) {
    return [];
  }

  const facts = await stat(filePath);
  const id = basename(filePath, '.jsonl');
  const preview = firstUserMessageText(entries);

  const filePathDirname = dirname(filePath);
  const projectFolder = dirname(dirname(filePathDirname));
  const sessionSummaries: readonly SessionSummary[] = [{
    agent: 'cursor',
    actualSessionId: id,
    id,
    filePath,
    projectId: basename(projectFolder),
    preview: preview == null ? undefined : humanPreview(preview, appConfig.previewLength),
    messageCount: conversationMessageCount(entries),
    firstTimestampMs: facts.mtimeMs,
    lastTimestampMs: facts.mtimeMs,
    modifiedMs: facts.mtimeMs,
    sizeBytes: facts.size,
  }];
  return sessionSummaries;
};

export const listCursorTranscripts = async (
  roots: readonly string[],
): Promise<readonly SessionSummary[]> => {
  const files = await Promise.all(roots
    .map((root) => {
      const path = join(root, 'projects');
      return listTree(path, TRANSCRIPT_DEPTH);
    }));
  const summaries = await Promise.all(files
    .flat()
    .filter(isTranscript)
    .map(transcriptSummary));

  return summaries.flat();
};
