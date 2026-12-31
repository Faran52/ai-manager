import { zip } from 'es-toolkit';

import { ISO_DATE_LENGTH } from '@lib/utils/formatUtils';
import {
  type AssistantTurnEntry,
  type HistoryEntry,
  pairToolOutcomes,
  type ToolOutcome,
} from '@services/history/historyService';
import { uniqueKeys } from '@utils/reactKeyUtils';

import {
  entryIsVisible,
  type MessageFilters,
  visibleAssistantBlocks,
} from './messageFilterUtils';

export interface TimelineEntryRow {
  readonly kind: 'entry';
  readonly entry: HistoryEntry;
  readonly key: string;
  readonly dimmed: boolean;
  // True when the row before it was the same speaker, so it needs no header of its own.
  readonly continues: boolean;
  // Every entry drawn in this row, so a jump to a folded call still lands on it.
  readonly timestamps: readonly string[];
}

export interface TimelineDateRow {
  readonly kind: 'date';
  readonly key: string;
  readonly timestampMs: number;
}

export type TimelineRow = TimelineEntryRow | TimelineDateRow;

export interface TimelineModel {
  readonly rows: readonly TimelineRow[];
  readonly pairs: ReadonlyMap<string, ToolOutcome>;
  readonly orphans: ReadonlyMap<string, readonly ToolOutcome[]>;
}

interface EntryDay {
  readonly key: string;
  readonly timestampMs: number;
}

interface DrawnItem {
  readonly index: number;
}

export interface PlacedRow<Item> {
  readonly item: Item;
  readonly row: TimelineRow;
  readonly previous: TimelineRow | undefined;
  readonly next: TimelineRow | undefined;
}

const entryIdentity = (entry: HistoryEntry): string => {
  return entry.kind === 'summary' ? `summary-${entry.text}` : `${entry.kind}-${entry.uuid}`;
};

// A summary carries no timestamp, so it inherits the day already being drawn.
const dayOf = (entry: HistoryEntry): EntryDay | undefined => {
  if (entry.kind === 'summary') {
    return undefined;
  }

  const timestampMs = Date.parse(entry.timestamp);

  const entryDay: EntryDay | undefined = Number.isNaN(timestampMs)
    ? undefined
    : {
        key: new Date(timestampMs)
          .toISOString()
          .slice(0, ISO_DATE_LENGTH),
        timestampMs,
      };
  return entryDay;
};

// A run of tool calls arrives as one assistant entry each, and a speaker, clock
// and model above every one buries the conversation. Only the first introduces itself.
const speaksAgain = (previous: HistoryEntry | undefined, entry: HistoryEntry): boolean => {
  if (previous?.kind !== entry.kind) {
    return false;
  }

  if (entry.kind === 'assistant' && previous.kind === 'assistant') {
    return previous.model === entry.model && previous.sidechain === entry.sidechain;
  }

  return entry.kind === 'user' && previous.kind === 'user' && previous.sidechain === entry.sidechain;
};

// Agents write one entry per call, so a run only folds once its entries share a row.
const joinCalls = (
  row: TimelineRow | undefined,
  entry: HistoryEntry,
  filters: MessageFilters,
): AssistantTurnEntry | null => {
  if (row?.kind !== 'entry' || row.entry.kind !== 'assistant' || entry.kind !== 'assistant') {
    return null;
  }

  const endsInCall = visibleAssistantBlocks(row.entry.blocks, filters).blocks.at(-1)?.blockType === 'tool-use';
  const onlyCalls = visibleAssistantBlocks(entry.blocks, filters).blocks
    .every((block) => {
      return block.blockType === 'tool-use';
    });

  const assistantTurnEntry: AssistantTurnEntry | null = endsInCall && onlyCalls
    ? {
        ...row.entry,
        blocks: [...row.entry.blocks, ...entry.blocks],
      }
    : null;
  return assistantTurnEntry;
};

const orphansOf = (
  entries: readonly HistoryEntry[],
  pairs: ReadonlyMap<string, ToolOutcome>,
): ReadonlyMap<string, readonly ToolOutcome[]> => {
  const map = new Map<string, readonly ToolOutcome[]>();

  for (const entry of entries) {
    if (entry.kind !== 'user' || entry.outcomes.length === 0) {
      continue;
    }

    map.set(entry.uuid, entry.outcomes
      .filter((outcome) => {
        return !pairs.has(outcome.toolUseId);
      }));
  }

  return map;
};

/*
 * A virtualized list indexes by position, so anything it does not count is an
 * unreserved gap: filtered entries are dropped here and separators are rows.
 */
export const buildTimelineModel = (
  entries: readonly HistoryEntry[],
  filters: MessageFilters,
): TimelineModel => {
  const pairs = pairToolOutcomes(entries);
  const keys = uniqueKeys(entries, entryIdentity);
  const rows: TimelineRow[] = [];

  let drawnDay = '';
  let previous: HistoryEntry | undefined;

  for (const [entry, key] of zip(entries, keys)) {
    if (!entryIsVisible(entry, filters, pairs)) {
      continue;
    }

    const day = dayOf(entry);
    const openedDay = day != null && day.key !== drawnDay;

    if (openedDay) {
      drawnDay = day.key;

      rows.push({
        kind: 'date',
        key: `date-${day.key}`,
        timestampMs: day.timestampMs,
      });
    }

    const continues = !openedDay && speaksAgain(previous, entry);
    const last = rows.at(-1);
    const joined = continues ? joinCalls(last, entry, filters) : null;
    const timestamps = entry.kind === 'summary' ? [] : [entry.timestamp];

    previous = entry;

    if (joined != null && last?.kind === 'entry') {
      rows[rows.length - 1] = {
        ...last,
        entry: joined,
        timestamps: [...last.timestamps, ...timestamps],
      };

      continue;
    }

    rows.push({
      kind: 'entry',
      entry,
      key,
      dimmed: entry.kind !== 'summary' && entry.sidechain,
      continues,
      timestamps,
    });
  }

  const timelineModel: TimelineModel = {
    rows,
    pairs,
    orphans: orphansOf(entries, pairs),
  };
  return timelineModel;
};

// The search jump lands on a timestamp, but a virtualizer scrolls to an index,
// so the lookup has to happen against the rows actually being drawn.
export const rowIndexForTimestamp = (
  rows: readonly TimelineRow[],
  timestamp: string | undefined,
): number => {
  if (timestamp == null) {
    return -1;
  }

  // Compared as times: some agents write no milliseconds, and a search hit always has them.
  const wantedMs = Date.parse(timestamp);

  return rows
    .findIndex((row) => {
      return row.kind === 'entry' && row.timestamps
        .some((written) => {
          return written === timestamp || Date.parse(written) === wantedMs;
        });
    });
};

// The floating date follows whatever row the viewport starts on, and a
// separator names its own day while an entry has to be asked for one.
export const dayAtRow = (rows: readonly TimelineRow[], index: number): number => {
  for (let cursor = Math.min(index, rows.length - 1); cursor >= 0; cursor -= 1) {
    const row = rows[cursor];

    if (row?.kind === 'date') {
      return row.timestampMs;
    }
  }

  return 0;
};

// Pairs what the virtualizer drew with its rows. A filter can shorten the list under an older window.
export const placeRows = <Item extends DrawnItem>(
  rows: readonly TimelineRow[],
  items: readonly Item[],
): readonly PlacedRow<Item>[] => {
  return items
    .flatMap((item) => {
      const row = rows[item.index];

      if (row == null) {
        return [];
      }

      const placed: PlacedRow<Item> = {
        item,
        row,
        previous: rows[item.index - 1],
        next: rows[item.index + 1],
      };
      const kept = [placed];
      return kept;
    });
};

export const rowKeyAt = (rows: readonly TimelineRow[], index: number): number | string => {
  return rows[index]?.key ?? index;
};
