import type { PatchHunk } from '@services/history/historyService';

export interface DiffRow {
  readonly kind: 'add' | 'remove' | 'context';
  readonly text: string;
}

const ROW_KINDS = new Map<string, DiffRow['kind']>([
  ['+', 'add'],
  ['-', 'remove'],
]);

// Splits unified-diff lines into typed rows for rendering.
export const rowsOf = (hunk: PatchHunk): readonly DiffRow[] => {
  return hunk.lines
    .map((line) => {
      const marker = line.charAt(0);
      const text = line.slice(1);

      const kind = ROW_KINDS.get(marker) ?? 'context';
      const row: DiffRow = {
        kind,
        text,
      };

      return row;
    });
};
