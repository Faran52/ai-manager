import { maxOf, minOf } from '@utils/arrayUtils';

import type { JsonValue } from '@utils/jsonUtils';
import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { HistoryEntry, SummaryTurnEntry } from '../types';

// Apart from sqliteUtils so a decoder in its own file reaches these without
// importing the dispatcher that imports it back.
export type SqliteEntry = Exclude<HistoryEntry, SummaryTurnEntry>;

export interface TimestampRange {
  readonly firstTimestampMs: number;
  readonly lastTimestampMs: number;
}

export interface DecodedSqliteSession {
  readonly actualSessionId: string;
  readonly cwd: string;
  readonly entries: readonly SqliteEntry[];
  readonly firstTimestampMs: number;
  readonly lastTimestampMs: number;
  readonly title?: string | undefined;
}

export const jsonNumber = (value: JsonValue | undefined): number | undefined => {
  return typeof value === 'number' ? value : undefined;
};

export const jsonString = (value: JsonValue | undefined): string | undefined => {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
};

export const sqliteText = (value: SQLOutputValue | undefined): string => {
  if (typeof value === 'string') {
    return value;
  }

  return value instanceof Uint8Array ? Buffer.from(value).toString() : '';
};

export const tableNames = (database: DatabaseSync): readonly string[] => {
  const statement = "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'";
  const rows = database
    .prepare(statement)
    .all();

  return rows
    .map((row) => {
      return String(row.name);
    });
};

export const tableSet = (database: DatabaseSync): ReadonlySet<string> => {
  const names = tableNames(database);
  return new Set(names);
};

// A Cursor composer runs to more bubbles than a spread into Math.min takes.
export const timestampRange = (entries: readonly SqliteEntry[]): TimestampRange => {
  const stamps = entries
    .map((entry) => {
      return Date.parse(entry.timestamp);
    });

  const range: TimestampRange = {
    firstTimestampMs: minOf(stamps, (stamp) => {
      return stamp;
    }),
    lastTimestampMs: maxOf(stamps, (stamp) => {
      return stamp;
    }),
  };
  return range;
};
