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
  objectAt,
  parseJsonContainer,
  textAt,
} from '@utils/jsonUtils';
import { humanPreview } from '@utils/titleUtils';

import { parseToolInput, splitUserText } from '../../session/utils/parserUtils';

import { conversationMessageCount, firstUserMessageText } from './outcomeUtils';
import { listTree } from './treeUtils';

import type { JsonObject, JsonValue } from '@utils/jsonUtils';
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
  return Object.fromEntries(Object.entries(input ?? {}).map(([key, value]) => {
    return [INPUT_KEYS.get(key) ?? key, value];
  }));
};

const assistantBlock = (part: JsonObject, id: string): readonly AssistantBlock[] => {
  const text = textAt(part, 'text');

  if (part.type === 'text' && text != null) {
    return [{
      blockType: 'text',
      text,
    }];
  }

  const recorded = textAt(part, 'name');

  if (part.type !== 'tool_use' || recorded == null) {
    return [];
  }

  const name = TOOL_NAMES.get(recorded) ?? recorded;

  return [{
    blockType: 'tool-use',
    call: {
      id,
      name,
      input: parseToolInput(name, toolInput(objectAt(part, 'input'))),
    },
  }];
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
    const blocks = parts.flatMap((part, position) => {
      return assistantBlock(part, `${turn.uuid}-${String(position)}`);
    });

    return blocks.length === 0
      ? []
      : [{
          ...turn,
          kind: 'assistant',
          blocks,
        }];
  }

  const text = parts.flatMap((part) => {
    return textAt(part, 'text') ?? [];
  }).join('\n').trim();

  if (textAt(line, 'role') !== 'user' || text.length === 0) {
    return [];
  }

  return [{
    ...turn,
    ...splitUserText(text.replaceAll(USER_QUERY_TAG, '').trim()),
    kind: 'user',
    outcomes: [],
  }];
};

export const parseCursorTranscript = (content: string, timestampMs: number): readonly HistoryEntry[] => {
  const timestamp = new Date(timestampMs).toISOString();

  return content.split('\n').flatMap((line, index) => {
    return entryFrom(parseJsonContainer(line), index, timestamp);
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

  return extname(filePath) === '.jsonl'
    && basename(filePath, '.jsonl') === basename(folder)
    && basename(dirname(folder)) === TRANSCRIPTS;
};

const transcriptSummary = async (filePath: string): Promise<readonly SessionSummary[]> => {
  const entries = await loadCursorTranscript(filePath);

  if (entries == null || entries.length === 0) {
    return [];
  }

  const facts = await stat(filePath);
  const id = basename(filePath, '.jsonl');
  const preview = firstUserMessageText(entries);

  return [{
    agent: 'cursor',
    actualSessionId: id,
    id,
    filePath,
    projectId: basename(dirname(dirname(dirname(filePath)))),
    preview: preview == null ? undefined : humanPreview(preview, appConfig.previewLength),
    messageCount: conversationMessageCount(entries),
    firstTimestampMs: facts.mtimeMs,
    lastTimestampMs: facts.mtimeMs,
    modifiedMs: facts.mtimeMs,
    sizeBytes: facts.size,
  }];
};

export const listCursorTranscripts = async (
  roots: readonly string[],
): Promise<readonly SessionSummary[]> => {
  const files = await Promise.all(roots.map((root) => {
    return listTree(join(root, 'projects'), TRANSCRIPT_DEPTH);
  }));
  const summaries = await Promise.all(files.flat().filter(isTranscript).map(transcriptSummary));

  return summaries.flat();
};
