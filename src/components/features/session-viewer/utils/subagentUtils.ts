import type { TimelineRow } from './timelineUtils';

export interface Subagent {
  // The call that started it.
  readonly key: string;
  // Row position, separators included, because that is what the timeline scrolls to.
  readonly index: number;
  readonly name: string;
  readonly type: string | undefined;
}

export const subagentsOf = (rows: readonly TimelineRow[]): readonly Subagent[] => {
  return rows
    .flatMap((row, index) => {
      if (row.kind === 'date' || row.entry.kind !== 'assistant') {
        return [];
      }

      return row.entry.blocks
        .flatMap((block) => {
          if (block.blockType !== 'tool-use' || block.call.input.kind !== 'task') {
            return [];
          }

          const { agentType, description } = block.call.input;
          const subagent: Subagent = {
            key: block.call.id,
            index,
            name: description ?? agentType ?? block.call.name,
            type: description == null ? undefined : agentType,
          };
          const found: readonly Subagent[] = [subagent];
          return found;
        });
    });
};
