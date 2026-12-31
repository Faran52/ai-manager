import type { MenuItem } from '@burni-ui/react';

export interface MenuRow extends Omit<MenuItem, 'items'> {
  readonly run?: (() => void)
    | undefined;
  readonly items?: readonly MenuRow[] | undefined;
}

// The kit reports the value of the row that was chosen, whichever level it is on.
export const runMenuRow = (rows: readonly MenuRow[], value: string): void => {
  rows
    .forEach((row) => {
      if (row.value === value) {
        row.run?.();
      }

      runMenuRow(row.items ?? [], value);
    });
};
