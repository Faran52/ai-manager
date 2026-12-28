import { fileURLToPath } from 'node:url';

import {
  type JsonObject,
  type JsonValue,
  textAt,
  valueAt,
} from '@utils/jsonUtils';

import { parseToolInput } from '../../session/utils/toolInputUtils';
import {
  COPILOT_BACKTICK_PATTERN,
  COPILOT_FILE_URL_PREFIX,
  COPILOT_INCLUDE_PATTERN,
  COPILOT_LINK_PATTERN,
  COPILOT_TOOL_NAMES,
  COPILOT_TRAILING_PUNCTUATION,
  COPILOT_URL_PATTERN,
} from '../constants';

import { plainString, valuesIn } from './copilotReplayUtils';

import type {
  TodoItem,
  ToolCall,
  ToolOutcome,
} from '../types';
import type { RawToolInput } from './claudeRawUtils';

interface ToolInvocationParts {
  readonly call: ToolCall;
  readonly outcome: ToolOutcome;
}

// Chat markdown stores targets either inline or inside a `{value}` part record.
const chatText = (part: JsonValue | undefined): string => {
  if (typeof part === 'string') {
    return part;
  }

  const inner = valueAt(part, 'value');

  return typeof inner === 'string' ? inner : '';
};

export const chatTextIn = (item: JsonObject, key: string): string => {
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

export const invocationOf = (item: JsonObject, fallbackId: string): ToolInvocationParts => {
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
