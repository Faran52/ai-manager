import { DatabaseSync } from 'node:sqlite';

import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  objectAt,
  parseJsonContainer,
} from '@utils/jsonUtils';

import { cursorEntry } from './cursorBubbleUtils';
import { cursorWorkspace, cursorWorkspaceFolders } from './cursorWorkspaceUtils';
import {
  type DecodedSqliteSession,
  jsonNumber,
  jsonString,
  sqliteText,
  tableSet,
  timestampRange,
} from './sqliteSharedUtils';

export interface CursorBubbleHeader {
  readonly bubbleId: string;
  readonly type: number;
}

const cursorBubbleHeaders = (metadata: JsonObject): readonly CursorBubbleHeader[] => {
  const headers = metadata.fullConversationHeadersOnly;

  if (!isJsonArray(headers)) {
    return [];
  }

  return headers
    .flatMap((header) => {
      if (!isJsonObject(header)) {
        return [];
      }

      const bubbleId = jsonString(header.bubbleId);
      const type = jsonNumber(header.type);

      const pair = bubbleId == null || type == null
        ? []
        : [{
            bubbleId,
            type,
          }];
      return pair;
    });
};

const cursorMetadataHeaders = (
  database: DatabaseSync,
  tables: ReadonlySet<string>,
): ReadonlyMap<string, JsonObject> => {
  const headers = new Map<string, JsonObject>();

  if (!tables.has('ItemTable')) {
    return headers;
  }

  const row = database
    .prepare("SELECT value FROM ItemTable WHERE key = 'composer.composerHeaders'")
    .get();
  const value = parseJsonContainer(sqliteText(row?.value));
  const composers = isJsonObject(value) && isJsonArray(value.allComposers) ? value.allComposers : [];

  for (const composer of composers) {
    if (!isJsonObject(composer)) {
      continue;
    }

    const id = jsonString(composer.composerId);

    if (id != null) {
      headers.set(id, composer);
    }
  }

  return headers;
};

export const cursorSessions = (
  database: DatabaseSync,
  databasePath: string,
  fallbackMs: number,
): readonly DecodedSqliteSession[] => {
  const tables = tableSet(database);

  if (!tables.has('cursorDiskKV')) {
    return [];
  }

  const rows = database
    .prepare(
      "SELECT key, value FROM cursorDiskKV WHERE key LIKE 'composerData:%' OR key LIKE 'bubbleId:%'",
    )
    .all();
  const headersById = cursorMetadataHeaders(database, tables);
  const folders = cursorWorkspaceFolders(databasePath);
  const metadataById = new Map<string, JsonObject>();
  const bubbleByKey = new Map<string, JsonObject>();

  for (const row of rows) {
    const key = sqliteText(row.key);
    const value = parseJsonContainer(sqliteText(row.value));

    if (!isJsonObject(value)) {
      continue;
    }

    if (key.startsWith('composerData:')) {
      metadataById.set(key.slice('composerData:'.length), value);
    }
    else {
      bubbleByKey.set(key, value);
    }
  }

  const decodedSqliteSessions: readonly DecodedSqliteSession[] = [...metadataById]
    .flatMap(([sessionId, metadata]) => {
      const header = headersById.get(sessionId);
      const merged = header == null
        ? metadata
        : {
            ...header,
            ...metadata,
          };
      const conversationMap = objectAt(merged, 'conversationMap');
      const headers = cursorBubbleHeaders(merged);
      const entries = headers
        .flatMap((header) => {
          const bubble = bubbleByKey.get(`bubbleId:${sessionId}:${header.bubbleId}`)
            ?? (conversationMap == null ? undefined : objectAt(conversationMap, header.bubbleId));
          return bubble == null ? [] : cursorEntry(header, bubble, merged, fallbackMs);
        });

      if (entries.length === 0) {
        return [];
      }

      const pair = [{
        actualSessionId: sessionId,
        cwd: cursorWorkspace(merged, databasePath, sessionId, folders),
        entries,
        ...timestampRange(entries),
        title: jsonString(merged.name),
      }];
      return pair;
    });
  return decodedSqliteSessions;
};
