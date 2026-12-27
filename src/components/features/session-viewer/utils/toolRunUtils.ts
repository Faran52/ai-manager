import type {
  AssistantBlock,
  ToolCall,
  ToolOutcome,
} from '@services/history/historyService';

type PlainBlock = Exclude<AssistantBlock, { readonly blockType: 'tool-use' }>;

export type TurnPart
  = | {
    readonly kind: 'block';
    readonly block: PlainBlock;
  }
  | {
    readonly kind: 'calls';
    readonly calls: readonly ToolCall[];
  };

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
    }
    else if (!isQuiet(block.call, outcomeFor(block.call.id))) {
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
