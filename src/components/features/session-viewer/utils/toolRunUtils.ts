import type {
  AssistantBlock,
  ToolCall,
  ToolOutcome,
} from '@services/history/historyService';

interface ToolUse {
  readonly blockType: 'tool-use';
}

interface BlockPart {
  readonly kind: 'block';
  readonly block: Exclude<AssistantBlock, ToolUse>;
}

interface CallsPart {
  readonly kind: 'calls';
  readonly calls: readonly ToolCall[];
}

export type TurnPart = BlockPart | CallsPart;

// A failed, interrupted or unanswered call is news, so it never folds. A
// checklist has no answer to wait for.
const isQuiet = (call: ToolCall, outcome: ToolOutcome | undefined): boolean => {
  return outcome == null ? call.input.kind === 'todo-write' : outcome.status === 'ok';
};

// A turn's blocks in order, with each run of successful calls gathered into one part.
export const turnPartsOf = (
  blocks: readonly AssistantBlock[],
  outcomeFor: (toolUseId: string) => ToolOutcome | undefined,
): readonly TurnPart[] => {
  const parts: TurnPart[] = [];
  let run: ToolCall[] | null = null;

  for (const block of blocks) {
    if (block.blockType !== 'tool-use') {
      run = null;

      parts.push({
        kind: 'block',
        block,
      });

      continue;
    }

    const outcome = outcomeFor(block.call.id);

    if (!isQuiet(block.call, outcome)) {
      run = null;

      parts.push({
        kind: 'calls',
        calls: [block.call],
      });
    }
    else if (run == null) {
      run = [block.call];

      parts.push({
        kind: 'calls',
        calls: run,
      });
    }
    else {
      run.push(block.call);
    }
  }

  return parts;
};
