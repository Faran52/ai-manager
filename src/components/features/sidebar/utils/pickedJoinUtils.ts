import type { SessionRow } from './sessionThreadUtils';

// The picked rows, and those that touch another picked one, by the side they touch it on.
export interface PickedJoins {
  readonly picked: ReadonlySet<SessionRow>;
  readonly above: ReadonlySet<SessionRow>;
  readonly below: ReadonlySet<SessionRow>;
}

export const NO_JOINS: PickedJoins = {
  picked: new Set(),
  above: new Set(),
  below: new Set(),
};

// Takes the rows as they stand on screen, the parts of an open thread included.
export const pickedJoins = (
  rows: readonly SessionRow[],
  isPicked: (row: SessionRow) => boolean,
): PickedJoins => {
  const picked = new Set(rows.filter(isPicked));

  const joinedTo = (step: number): ReadonlySet<SessionRow> => {
    const joined = rows
      .filter((row, index) => {
        const neighbour = rows[index + step];

        return neighbour != null && picked.has(row) && picked.has(neighbour);
      });

    return new Set(joined);
  };

  const joins: PickedJoins = {
    picked,
    above: joinedTo(-1),
    below: joinedTo(1),
  };
  return joins;
};
