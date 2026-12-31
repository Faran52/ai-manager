import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATABASE_WAIT_MS = 5000;

export const filesIn = async (folder: string, pattern: RegExp, recursive = false): Promise<readonly string[]> => {
  try {
    const dirents = await readdir(folder, {
      recursive,
      withFileTypes: true,
    });

    return dirents
      .filter((dirent) => {
        return dirent.isFile() && pattern.test(dirent.name);
      })
      .map((dirent) => {
        return join(dirent.parentPath, dirent.name);
      });
  }
  catch {
    return [];
  }
};

export const hasColumn = (database: DatabaseSync, table: string, column: string): boolean => {
  return database
    .prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?')
    .get(table, column) != null;
};

// Every database is locked before the work starts, and all are committed in order once it is done.
export const withLockedDatabases = async (
  paths: readonly string[],
  work: (databases: readonly DatabaseSync[]) => Promise<void>,
): Promise<void> => {
  const databases: DatabaseSync[] = [];

  try {
    for (const path of paths) {
      const database = new DatabaseSync(path, { timeout: DATABASE_WAIT_MS });

      databases.push(database);
      database.exec('BEGIN IMMEDIATE');
    }

    await work(databases);

    for (const database of databases) {
      database.exec('COMMIT');
    }
  }
  finally {
    // Closing rolls back whatever was not committed.
    for (const database of databases) {
      database.close();
    }
  }
};
