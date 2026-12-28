import {
  COMMAND_ARGS,
  COMMAND_ECHO,
  COMMAND_NAME,
  COMMAND_OUTPUT,
  COMMAND_OUTPUT_TAGS,
} from '../constants';

import { parseToolCall } from './toolInputUtils';
import { attachedImages, outcomeFromBlock } from './toolOutcomeUtils';
import { splitUserText } from './userTextUtils';

import type {
  AssistantBlock,
  AssistantTurnEntry,
  HistoryEntry,
  SystemTurnEntry,
  UserTurnEntry,
} from '../../history/types';
import type {
  RawContentBlock,
  RawHistoryLine,
  RawMessagePayload,
  RawToolResultBlock,
} from '../../history/utils/claudeRawUtils';

const isRawHistoryLine = (value: unknown): value is RawHistoryLine => {
  return typeof value === 'object' && value !== null;
};

const parseUsage = (
  payload: RawMessagePayload,
): AssistantTurnEntry['usage'] => {
  const { usage } = payload;

  if (usage == null) {
    return undefined;
  }

  const turnUsage: AssistantTurnEntry['usage'] = {
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
  };
  return turnUsage;
};

const asBlocks = (payload: RawMessagePayload): readonly RawContentBlock[] => {
  return typeof payload.content === 'string' ? [] : (payload.content ?? []);
};

const commandLabel = (text: string): string | undefined => {
  const name = COMMAND_NAME.exec(text)?.[1];

  if (name == null) {
    return undefined;
  }

  const args = COMMAND_ARGS
    .exec(text)?.[1]
    ?.trim() ?? '';

  return args.length > 0 ? `${name} ${args}` : name;
};

const userText = (content: string | undefined, blocks: readonly RawContentBlock[]): string => {
  if (content != null) {
    return content;
  }

  const texts = blocks
    .map((block) => {
      return block.type === 'text' ? (block.text ?? '') : '';
    })
    .filter((text) => {
      return text.length > 0;
    });

  return texts.join('\n\n');
};

const parseUserTurn = (raw: RawHistoryLine): UserTurnEntry | undefined => {
  const payload = raw.message;

  if (payload == null) {
    return undefined;
  }

  const blocks = asBlocks(payload);
  const outcomeBlocks = blocks
    .filter((block): block is RawToolResultBlock => {
      return block.type === 'tool_result'
        || block.type === 'mcp_tool_result'
        || block.type === 'web_search_tool_result'
        || block.type === 'web_fetch_tool_result';
    });
  const sideChannel = typeof raw.toolUseResult === 'string' ? undefined : raw.toolUseResult;
  const outcomes = outcomeBlocks
    .map((block) => {
      return outcomeFromBlock(
        block,
        outcomeBlocks.length === 1 ? sideChannel : undefined,
      );
    });
  const rawText = userText(
    typeof payload.content === 'string' ? payload.content : undefined,
    blocks,
  );
  const command = typeof payload.content === 'string' ? commandLabel(payload.content) : undefined;
  const images = attachedImages(blocks);
  // A slash command's stdout is real text, so it is unwrapped and dimmed; its
  // caveat and <command-*> echo are noise the chip already covers, so they go.
  const isOutput = COMMAND_OUTPUT.test(rawText);
  const stripped = rawText
    .replace(COMMAND_ECHO, '')
    .trim();
  const text = isOutput
    ? rawText
        .replace(COMMAND_OUTPUT_TAGS, '')
        .trim()
    : stripped;
  // A turn left with nothing after stripping command scaffolding, and no chip of
  // its own to stand in for it, has nothing to render.
  const scaffoldingOnly = text.length === 0
    && (isOutput || stripped.length < rawText.trim().length);

  if (scaffoldingOnly && command == null && images.length === 0 && outcomes.length === 0) {
    return undefined;
  }

  const splitText = splitUserText(text);

  const userTurnEntry: UserTurnEntry | undefined = {
    kind: 'user',
    uuid: raw.uuid ?? '',
    timestamp: raw.timestamp ?? '',
    sidechain: raw.isSidechain === true,
    meta: raw.isMeta === true || splitText.meta || isOutput,
    text: command != null ? '' : splitText.text,
    ...(splitText.injectedText == null ? {} : { injectedText: splitText.injectedText }),
    command,
    ...(images.length === 0 ? {} : { images }),
    outcomes,
  };
  return userTurnEntry;
};

const parseAssistantTurn = (raw: RawHistoryLine): AssistantTurnEntry | undefined => {
  const payload = raw.message;

  if (payload == null) {
    return undefined;
  }

  const blocks: AssistantBlock[] = [];

  for (const block of asBlocks(payload)) {
    switch (block.type) {
      case 'text': {
        const text = block.text ?? '';

        if (text.length > 0) {
          blocks.push({
            blockType: 'text',
            text,
          });
        }

        break;
      }

      case 'thinking': {
        const thinking = block.thinking ?? '';

        if (thinking.length > 0) {
          blocks.push({
            blockType: 'thinking',
            thinking,
          });
        }

        break;
      }

      case 'redacted_thinking':
        blocks.push({ blockType: 'redacted' });
        break;
      case 'tool_use':
      case 'mcp_tool_use':

      case 'server_tool_use': {
        const call = parseToolCall(block);

        if (call != null) {
          blocks.push({
            blockType: 'tool-use',
            call,
          });
        }

        break;
      }

      default:
        break;
    }
  }

  const assistantTurnEntry: AssistantTurnEntry | undefined = {
    kind: 'assistant',
    uuid: raw.uuid ?? '',
    timestamp: raw.timestamp ?? '',
    sidechain: raw.isSidechain === true,
    model: payload.model,
    stopReason: payload.stop_reason,
    usage: parseUsage(payload),
    costUsd: raw.costUSD,
    durationMs: raw.durationMs,
    blocks,
  };
  return assistantTurnEntry;
};

const systemText = (raw: RawHistoryLine): string => {
  const { content } = raw;

  if (typeof content !== 'string') {
    return '';
  }

  return COMMAND_OUTPUT.test(content)
    ? content
        .replace(COMMAND_OUTPUT_TAGS, '')
        .trim()
    : content;
};

const parseSystemTurn = (raw: RawHistoryLine): SystemTurnEntry | undefined => {
  const text = systemText(raw);

  // A system line with no content of its own is telemetry, not conversation:
  // turn_duration, stop_hook_summary, the empty command echo.
  if (text.length === 0) {
    return undefined;
  }

  const systemTurnEntry: SystemTurnEntry | undefined = {
    kind: 'system',
    uuid: raw.uuid ?? '',
    timestamp: raw.timestamp ?? '',
    sidechain: raw.isSidechain === true,
    level: raw.level,
    subtype: raw.subtype,
    text,
  };
  return systemTurnEntry;
};

const fromRawLine = (raw: RawHistoryLine): HistoryEntry | undefined => {
  switch (raw.type) {
    case 'user':
      return parseUserTurn(raw);
    case 'assistant':
      return parseAssistantTurn(raw);
    case 'system':
      return parseSystemTurn(raw);

    case 'summary': {
      const text = raw.summary ?? '';

      const historyEntry: HistoryEntry | undefined = text.length > 0
        ? {
            kind: 'summary',
            text,
          }
        : undefined;
      return historyEntry;
    }

    default:
      return undefined;
  }
};

export const parseHistoryLine = (line: string): HistoryEntry | undefined => {
  const trimmed = line.trim();

  if (trimmed.length === 0) {
    return undefined;
  }

  try {
    const value: unknown = JSON.parse(trimmed);

    return isRawHistoryLine(value) ? fromRawLine(value) : undefined;
  }
  catch {
    return undefined;
  }
};
