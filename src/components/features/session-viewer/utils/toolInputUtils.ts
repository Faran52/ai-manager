import {
  diffLines,
  type FileEditInput,
  type FileWriteInput,
  type MultiEditInput,
  type ToolCall,
  type ToolInputRow,
} from '@services/history/historyService';

interface RowedInputDiscriminator {
  readonly kind: 'file-read' | 'search-files' | 'web-search'
    | 'web-fetch' | 'task' | 'skill' | 'generic';
}

export type RowedInput = Extract<ToolCall['input'], RowedInputDiscriminator>;

export type FileChange = FileEditInput | FileWriteInput | MultiEditInput;

const PROMPT_PREVIEW = 300;

export const inputRows = (input: RowedInput): readonly ToolInputRow[] => {
  switch (input.kind) {
    case 'file-read': {
      const toolInputRows: readonly ToolInputRow[] = [{
        label: 'read',
        value: input.path,
      }];
      return toolInputRows;
    }

    case 'search-files': {
      const toolInputRows: readonly ToolInputRow[] = [
        {
          label: input.tool,
          value: input.pattern,
        },
        ...(input.searchPath != null
          ? [{
              label: 'in',
              value: input.searchPath,
            }]
          : []),
      ];
      return toolInputRows;
    }

    case 'web-search': {
      const toolInputRows: readonly ToolInputRow[] = [{
        label: 'query',
        value: input.query,
      }];
      return toolInputRows;
    }

    case 'web-fetch': {
      const toolInputRows: readonly ToolInputRow[] = [{
        label: 'url',
        value: input.url,
      }];
      return toolInputRows;
    }

    case 'task': {
      const toolInputRows: readonly ToolInputRow[] = [
        ...(input.agentType != null
          ? [{
              label: 'agent',
              value: input.agentType,
            }]
          : []),
        ...(input.description != null
          ? [{
              label: 'task',
              value: input.description,
            }]
          : []),
        ...(input.prompt != null
          ? [{
              label: 'prompt',
              value: input.prompt.slice(0, PROMPT_PREVIEW),
            }]
          : []),
      ];
      return toolInputRows;
    }

    case 'skill': {
      const toolInputRows: readonly ToolInputRow[] = [
        ...(input.skill != null
          ? [{
              label: 'skill',
              value: input.skill,
            }]
          : []),
        ...(input.prompt != null
          ? [{
              label: 'prompt',
              value: input.prompt.slice(0, PROMPT_PREVIEW),
            }]
          : []),
      ];
      return toolInputRows;
    }

    case 'generic': {
      const toolInputRows: readonly ToolInputRow[] = [...input.rows];
      return toolInputRows;
    }
  }
};

// The request rather than the result: where an agent recorded the change it
// actually applied, the card shows that instead.
export const changeOf = (input: FileChange): ReturnType<typeof diffLines> => {
  if (input.kind === 'file-write') {
    return diffLines('', input.content);
  }

  if (input.kind === 'file-edit') {
    return diffLines(input.oldString, input.newString);
  }

  return input.edits
    .flatMap((edit) => {
      return diffLines(edit.oldString, edit.newString);
    });
};
