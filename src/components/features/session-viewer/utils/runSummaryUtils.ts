import type { ToolCall } from '@services/history/historyService';

export interface RunStep {
  // The phrase it is told in: "read 3 files", "ran a command".
  readonly labelKey: string;
  readonly count: number;
}

type InputKind = ToolCall['input']['kind'];

const LABEL_KEYS: Record<InputKind, string> = {
  'file-read': 'stepsRead',
  'file-write': 'stepsEdited',
  'file-edit': 'stepsEdited',
  'multi-edit': 'stepsEdited',
  'search-files': 'stepsSearched',
  'bash': 'stepsRan',
  'web-search': 'stepsWeb',
  'web-fetch': 'stepsWeb',
  'task': 'stepsTask',
  'todo-write': 'stepsTodo',
  'skill': 'stepsOther',
  'generic': 'stepsOther',
};

// What the run did, first things first. A file touched twice is still one file.
export const runSteps = (calls: readonly ToolCall[]): readonly RunStep[] => {
  const targets = new Map<string, Set<string>>();

  for (const { id, input } of calls) {
    const labelKey = LABEL_KEYS[input.kind];
    const target = 'path' in input ? input.path : id;
    const seen = targets.get(labelKey) ?? new Set<string>();

    seen.add(target);
    targets.set(labelKey, seen);
  }

  const entries = [...targets];

  return entries
    .map(([labelKey, seen]) => {
      const step: RunStep = {
        labelKey,
        count: seen.size,
      };
      return step;
    });
};
