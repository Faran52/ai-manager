import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  objectAt,
  parseJsonContainer,
} from '@utils/jsonUtils';

import { parseToolInput } from '../../session/utils/toolInputUtils';
import { splitUserText } from '../../session/utils/userTextUtils';

import {
  jsonNumber,
  jsonString,
  type SqliteEntry,
} from './sqliteSharedUtils';

import type {
  AssistantBlock,
  ToolOutcome,
  ToolStatus,
} from '../types';
import type { RawToolInput } from './claudeRawUtils';
import type { CursorBubbleHeader } from './cursorUtils';

interface CursorToolParts {
  readonly block: AssistantBlock;
  readonly outcome: ToolOutcome;
}

const cursorThinkingBlocks = (bubble: JsonObject): readonly AssistantBlock[] => {
  const values = bubble.allThinkingBlocks;
  const thought = jsonString(bubble.text) ?? '';

  // Older bubbles carry a single thought on the bubble itself.
  if (bubble.isThought === true && thought.length > 0) {
    const assistantBlocks: readonly AssistantBlock[] = [{
      blockType: 'thinking',
      thinking: thought,
    }];
    return assistantBlocks;
  }

  if (!isJsonArray(values)) {
    return [];
  }

  return values
    .flatMap((value) => {
      let text: string | undefined;

      if (typeof value === 'string') {
        text = value;
      }
      else if (isJsonObject(value)) {
        text = jsonString(value.text);
      }

      const thoughts: readonly AssistantBlock[] = text == null || text.length === 0
        ? []
        : [{
            blockType: 'thinking',
            thinking: text,
          }];

      return thoughts;
    });
};

// Cursor names its tools after its own commands, the viewer speaks the shared set.
const CURSOR_TOOL_NAMES = new Map<string, string>([
  ['read_file', 'Read'],
  ['view_file', 'Read'],
  ['write_to_file', 'Write'],
  ['create_file', 'Write'],
  ['edit_file', 'Write'],
  ['execute_command', 'Bash'],
  ['run_terminal_cmd', 'Bash'],
  ['list_directory', 'Glob'],
  ['list_dir', 'Glob'],
  ['search_files', 'Grep'],
  ['codebase_search', 'Grep'],
  ['grep_search', 'Grep'],
  ['web_search', 'WebSearch'],
  ['web_fetch', 'WebFetch'],
  ['fetch_url', 'WebFetch'],
]);

const cursorToolStatus = (status: string | undefined): ToolStatus => {
  return status === 'error' || status === 'rejected' ? 'error' : 'ok';
};

const cursorToolArguments = (rawArgs: string | undefined): RawToolInput => {
  const parsed = parseJsonContainer(rawArgs ?? '{}');

  return isJsonObject(parsed) ? (parsed) : {};
};

// Cursor keeps the call on the assistant bubble and its result in the same bubble's text.
const cursorToolParts = (
  bubble: JsonObject,
  bubbleId: string,
  text: string,
): CursorToolParts | undefined => {
  const data = objectAt(bubble, 'toolFormerData');

  if (data == null) {
    return undefined;
  }

  const name = CURSOR_TOOL_NAMES.get(jsonString(data.name) ?? '')
    ?? jsonString(data.name)
    ?? 'Tool';
  const toolUseId = jsonString(data.toolCallId) ?? bubbleId;

  const input = cursorToolArguments(jsonString(data.rawArgs));
  const status = jsonString(data.status);
  const toolParts: CursorToolParts | undefined = {
    block: {
      blockType: 'tool-use',
      call: {
        id: toolUseId,
        name,
        input: parseToolInput(name, input),
      },
    },
    outcome: {
      toolUseId,
      status: cursorToolStatus(status),
      text: text.length > 0 ? text : undefined,
      images: [],
    },
  };
  return toolParts;
};

export const cursorEntry = (
  header: CursorBubbleHeader,
  bubble: JsonObject,
  metadata: JsonObject,
  fallbackMs: number,
): readonly SqliteEntry[] => {
  const text = jsonString(bubble.text) ?? '';
  const rawTimestamp = jsonNumber(bubble.createdAt) ?? jsonNumber(metadata.createdAt) ?? fallbackMs;
  const timestamp = new Date(rawTimestamp).toISOString();

  if (header.type === 1) {
    const splitText = splitUserText(text);

    const sqliteEntries: readonly SqliteEntry[] = [{
      kind: 'user',
      uuid: header.bubbleId,
      timestamp,
      sidechain: false,
      meta: splitText.meta,
      text: splitText.text,
      ...(splitText.injectedText == null ? {} : { injectedText: splitText.injectedText }),
      outcomes: [],
    }];
    return sqliteEntries;
  }

  if (header.type !== 2) {
    return [];
  }

  const modelConfig = objectAt(metadata, 'modelConfig');
  const toolParts = cursorToolParts(bubble, header.bubbleId, text);
  const blocks: AssistantBlock[] = [...cursorThinkingBlocks(bubble)];

  if (toolParts != null) {
    blocks.push(toolParts.block);
  }
  else if (text.length > 0 && bubble.isThought !== true) {
    blocks.push({
      blockType: 'text',
      text,
    });
  }

  if (blocks.length === 0) {
    return [];
  }

  const assistant: SqliteEntry = {
    kind: 'assistant',
    uuid: header.bubbleId,
    timestamp,
    sidechain: false,
    model: modelConfig == null ? undefined : jsonString(modelConfig.modelName),
    blocks,
  };

  if (toolParts == null) {
    const sqliteEntries: readonly SqliteEntry[] = [assistant];
    return sqliteEntries;
  }

  // Outcomes ride on a user turn so pairToolOutcomes can link them to the call.
  const entries: readonly SqliteEntry[] = [assistant, {
    kind: 'user',
    uuid: `${header.bubbleId}-outcomes`,
    timestamp,
    sidechain: false,
    meta: false,
    text: '',
    outcomes: [toolParts.outcome],
  }];
  return entries;
};
