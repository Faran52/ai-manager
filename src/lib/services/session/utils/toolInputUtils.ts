import type {
  SingleEdit,
  TodoItem,
  ToolCall,
  ToolCallInput,
  ToolInputRow,
} from '../../history/types';
import type {
  RawSingleEdit,
  RawToolInput,
  RawToolUseBlock,
} from '../../history/utils/claudeRawUtils';

export const parseToolCall = (block: RawToolUseBlock): ToolCall | undefined => {
  const {
    id,
    name,
    input,
  } = block;

  if (id == null || id.length === 0) {
    return undefined;
  }

  const resolvedName = name ?? 'unknown';

  const toolCall: ToolCall | undefined = {
    id,
    name: resolvedName,
    ...(block.server_name == null ? {} : { serverName: block.server_name }),
    input: parseToolInput(resolvedName, input ?? {}),
  };
  return toolCall;
};

const todoItems = (input: RawToolInput): readonly TodoItem[] => {
  return (input.todos ?? [])
    .flatMap((todo) => {
      const content = todo.content ?? '';

      const pair = content.length > 0
        ? [{
            content,
            status: todo.status ?? 'pending',
            activeForm: todo.activeForm,
          }]
        : [];
      return pair;
    });
};

// Keys `parseToolInput` already renders through a typed shape, so a generic row would repeat them.
const TYPED_INPUT_KEYS = new Set([
  'file_path',
  'path',
  'pattern',
  'query',
  'url',
  'command',
  'description',
  'prompt',
  'skill',
  'limit',
  'offset',
]);

const genericRows = (input: RawToolInput): readonly ToolInputRow[] => {
  const candidates: readonly (readonly [string, unknown])[] = [
    ['file', input.file_path],
    ['path', input.path],
    ['pattern', input.pattern],
    ['query', input.query],
    ['url', input.url],
    ['command', input.command],
    ['description', input.description],
    ['prompt', input.prompt],
    ['skill', input.skill],
  ];

  const rows = candidates
    .flatMap<ToolInputRow>(([label, value]) => {
      const pair = typeof value === 'string' && value.length > 0
        ? [{
            label,
            value,
          }]
        : [];
      return pair;
    });

  if (typeof input.limit === 'number') {
    rows.push({
      label: 'limit',
      value: String(input.limit),
    });
  }

  if (typeof input.offset === 'number') {
    rows.push({
      label: 'offset',
      value: String(input.offset),
    });
  }

  for (const [label, value] of Object.entries(input)) {
    if (TYPED_INPUT_KEYS.has(label) || value == null) {
      continue;
    }

    const formatted = typeof value === 'string' ? value : JSON.stringify(value);

    if (formatted.length > 0) {
      rows.push({
        label,
        value: formatted,
      });
    }
  }

  return rows;
};

/*
 * Agents disagree about casing: Claude writes file_path, others filePath. Reading
 * both keeps one shape downstream and stops an edit arriving with no file.
 */
const pathOf = (input: RawToolInput): string => {
  return input.file_path ?? input.filePath ?? '';
};

const editOf = (edit: RawSingleEdit): SingleEdit => {
  const singleEdit: SingleEdit = {
    oldString: edit.old_string ?? edit.oldString ?? '',
    newString: edit.new_string ?? edit.newString ?? '',
    replaceAll: (edit.replace_all ?? edit.replaceAll) === true,
  };
  return singleEdit;
};

export const parseToolInput = (name: string, input: RawToolInput): ToolCallInput => {
  switch (name) {
    case 'Bash': {
      const toolCallInput: ToolCallInput = {
        kind: 'bash',
        command: input.command ?? '',
        description: input.description,
      };
      return toolCallInput;
    }

    case 'Write': {
      const toolCallInput: ToolCallInput = {
        kind: 'file-write',
        path: pathOf(input),
        content: input.content ?? '',
      };
      return toolCallInput;
    }

    case 'Edit': {
      const toolCallInput: ToolCallInput = {
        kind: 'file-edit',
        path: pathOf(input),
        ...editOf(input),
      };
      return toolCallInput;
    }

    case 'MultiEdit': {
      const toolCallInput: ToolCallInput = {
        kind: 'multi-edit',
        path: pathOf(input),
        edits: (input.edits ?? []).map(editOf),
      };
      return toolCallInput;
    }

    case 'Read': {
      const toolCallInput: ToolCallInput = {
        kind: 'file-read',
        path: pathOf(input),
        offset: input.offset,
        limit: input.limit,
      };
      return toolCallInput;
    }

    case 'Glob': {
      const toolCallInput: ToolCallInput = {
        kind: 'search-files',
        tool: 'glob',
        pattern: input.pattern ?? '',
        searchPath: input.path,
      };
      return toolCallInput;
    }

    case 'Grep': {
      const toolCallInput: ToolCallInput = {
        kind: 'search-files',
        tool: 'grep',
        pattern: input.pattern ?? '',
        searchPath: input.path,
      };
      return toolCallInput;
    }

    case 'WebSearch':

    case 'web_search': {
      const toolCallInput: ToolCallInput = {
        kind: 'web-search',
        query: input.query ?? '',
      };
      return toolCallInput;
    }

    case 'WebFetch':

    case 'web_fetch': {
      const toolCallInput: ToolCallInput = {
        kind: 'web-fetch',
        url: input.url ?? '',
        prompt: input.prompt,
      };
      return toolCallInput;
    }

    case 'TodoWrite': {
      const toolCallInput: ToolCallInput = {
        kind: 'todo-write',
        todos: todoItems(input),
      };
      return toolCallInput;
    }

    case 'Task':

    case 'Agent': {
      const toolCallInput: ToolCallInput = {
        kind: 'task',
        agentType: input.subagent_type,
        description: input.description,
        prompt: input.prompt,
      };
      return toolCallInput;
    }

    case 'Skill': {
      const toolCallInput: ToolCallInput = {
        kind: 'skill',
        skill: input.skill,
        prompt: input.prompt,
      };
      return toolCallInput;
    }

    default: {
      const toolCallInput: ToolCallInput = {
        kind: 'generic',
        title: name,
        rows: genericRows(input),
      };
      return toolCallInput;
    }
  }
};
