import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import {
  isJsonArray,
  isJsonObject,
  type JsonObject,
  objectAt,
  parseJsonContainer,
} from '@utils/jsonUtils';

import { jsonString, sqliteText } from './sqliteSharedUtils';

const folderOf = (directory: string): string | undefined => {
  try {
    const path = join(directory, 'workspace.json');
    const parsed = parseJsonContainer(readFileSync(path, 'utf8'));
    const folder = isJsonObject(parsed) ? jsonString(parsed.folder) : undefined;

    return folder == null ? undefined : fileURLToPath(folder);
  }
  catch {
    return undefined;
  }
};

const composerIdsOf = (directory: string): readonly string[] => {
  try {
    const database = new DatabaseSync(join(directory, 'state.vscdb'), { readOnly: true });

    try {
      const row = database
        .prepare(
          "SELECT value FROM ItemTable WHERE key = 'composer.composerData'",
        )
        .get();
      const parsed = parseJsonContainer(sqliteText(row?.value));
      const ids = isJsonObject(parsed) ? parsed.selectedComposerIds : undefined;

      return isJsonArray(ids)
        ? ids
            .flatMap((id) => {
              const text = jsonString(id);

              const pair = text == null ? [] : [text];
              return pair;
            })
        : [];
    }
    finally {
      database.close();
    }
  }
  catch {
    return [];
  }
};

/*
 * Cursor keeps every composer in the one global store and the folder it belongs
 * to in the workspace store beside it, joined by composer id. Without this every
 * session files itself under globalStorage, which is not a project anyone has.
 */
export const cursorWorkspaceFolders = (databasePath: string): ReadonlyMap<string, string> => {
  const databasePathDirname = dirname(databasePath);
  const root = join(dirname(databasePathDirname), 'workspaceStorage');
  const folders = new Map<string, string>();

  let directories: readonly string[] = [];

  try {
    directories = readdirSync(root);
  }
  catch {
    return folders;
  }

  for (const entry of directories) {
    const directory = join(root, entry);
    const folder = folderOf(directory);

    if (folder != null) {
      for (const id of composerIdsOf(directory)) {
        folders.set(id, folder);
      }
    }
  }

  return folders;
};

export const cursorWorkspace = (
  metadata: JsonObject,
  databasePath: string,
  composerId: string,
  folders: ReadonlyMap<string, string>,
): string => {
  const identifier = objectAt(metadata, 'workspaceIdentifier');
  const uri = identifier == null ? undefined : objectAt(identifier, 'uri');

  return (uri == null ? undefined : jsonString(uri.fsPath))
    ?? folders.get(composerId)
    ?? dirname(databasePath);
};
