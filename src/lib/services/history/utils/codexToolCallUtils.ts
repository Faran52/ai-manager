import {
  CODEX_HELPER,
  CODEX_JSON_PAIR,
  CODEX_ROW_LIMIT,
} from '../constants';

import {
  type DecodedCodexTool,
  parsePatchEnvelope,
  patchDecoded,
} from './codexPatchUtils';
import {
  patchText,
  shellCommands,
  stringField,
  unescape,
} from './codexSourceUtils';

import type { TodoItem, ToolInputRow } from '../types';

const planTodos = (source: string): readonly TodoItem[] => {
  const opener = /["']?plan["']?\s*:\s*\[/u.exec(source);

  if (opener?.index == null) {
    return [];
  }

  const slice = source.slice(opener.index + opener[0].length);

  const todoItems: readonly TodoItem[] = [...slice.matchAll(/\{[^{}]*\}/gu)]
    .flatMap((match) => {
      const step = stringField(match[0], 'step') ?? stringField(match[0], 'description');

      const pair = step == null || step.length === 0
        ? []
        : [{
            content: step,
            status: stringField(match[0], 'status') ?? 'pending',
          }];
      return pair;
    });
  return todoItems;
};

// Every `"key": "value"` pair we can read, from a JSON argument blob or JS with an
// embedded object literal. Enough to fill a card that would otherwise be blank.
const fieldRows = (source: string): readonly ToolInputRow[] => {
  const seen = new Set<string>();

  const toolInputRows: readonly ToolInputRow[] = [...source.matchAll(CODEX_JSON_PAIR)]
    .flatMap((match) => {
      const label = match[1];
      const raw = match[2];

      if (label == null || raw == null || seen.has(label)) {
        return [];
      }

      seen.add(label);

      const pair = [{
        label,
        value: unescape(raw).slice(0, CODEX_ROW_LIMIT),
      }];
      return pair;
    });
  return toolInputRows;
};

const mcpDecoded = (id: string, source: string, helper: string): DecodedCodexTool => {
  const rest = helper.slice('mcp__'.length);
  const separator = rest.indexOf('__');
  const server = separator < 0 ? rest : rest.slice(0, separator);
  const tool = separator < 0 ? rest : rest.slice(separator + 2);

  const decodedCodexTool: DecodedCodexTool = {
    call: {
      id,
      name: tool,
      serverName: server,
      input: {
        kind: 'generic',
        title: tool,
        rows: fieldRows(source),
      },
    },
  };
  return decodedCodexTool;
};

const genericDecoded = (id: string, name: string, source: string): DecodedCodexTool => {
  const decodedCodexTool: DecodedCodexTool = {
    call: {
      id,
      name,
      input: {
        kind: 'generic',
        title: name,
        rows: fieldRows(source),
      },
    },
  };
  return decodedCodexTool;
};

// Codex records a tool call as JS source calling a `tools.*` helper (newer `exec`)
// or as a JSON argument blob (older `function_call`). Either reads into `ToolCall`.
const SHELL_HELPERS = new Set(['exec_command', 'exec']);

const SHELL_NAMES = new Set([
  'shell',
  'exec_command',
  'local_shell',
]);

export const decodeCodexTool = (
  name: string | undefined,
  source: string | undefined,
  callId: string,
): DecodedCodexTool => {
  const src = source ?? '';
  const patch = patchText(src);

  if (patch != null) {
    const patchEnvelope = parsePatchEnvelope(patch);
    return patchDecoded(callId, patchEnvelope);
  }

  const helper = CODEX_HELPER.exec(src)?.[1];

  if (helper?.startsWith('mcp__') === true) {
    return mcpDecoded(callId, src, helper);
  }

  if (helper === 'update_plan') {
    const decodedCodexTool: DecodedCodexTool = {
      call: {
        id: callId,
        name: 'update_plan',
        input: {
          kind: 'todo-write',
          todos: planTodos(src),
        },
      },
    };
    return decodedCodexTool;
  }

  const commands = shellCommands(src);
  // `name` is the wrapper Codex ran the call under, always `exec` for the newer
  // format, so the shell decision rests on the helper or an older name instead.
  const shell = commands.length > 0
    || SHELL_HELPERS.has(helper ?? '')
    || SHELL_NAMES.has(name ?? '');

  if (shell) {
    const decodedCodexTool: DecodedCodexTool = {
      call: {
        id: callId,
        name: 'Bash',
        input: {
          kind: 'bash',
          command: commands.join('\n'),
          description: undefined,
        },
      },
    };
    return decodedCodexTool;
  }

  return genericDecoded(callId, helper ?? name ?? 'tool', src);
};
