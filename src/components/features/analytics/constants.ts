/*
 * Cells and the legend read this one list, so the key cannot drift from the
 * grid. It tracks the accent rather than --ok, which would ignore the reader
 * choice in Settings. Idle is --recess so quiet and nothing look different.
 */
export const WASH_SCALE = [
  'bg-recess',
  'bg-primary/40',
  'bg-primary/70',
  'bg-primary',
] as const;

// Half a year, which small fixed cells fit beside the weekday names.
export const WEEKS_SHOWN = 26;

export const DAYS_IN_WEEK = 7;

// How deep a ranked list goes before it stops telling the reader anything.
export const ROWS_SHOWN = 5;
