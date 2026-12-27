import { stat } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { appConfig } from '@config/appConfig';

import { hasString, isObject } from '@lib/utils/jsonUtils';
import { containedIn } from '@utils/pathUtils';
import { humanPreview } from '@utils/titleUtils';

import { listCursorTranscripts, loadCursorTranscript } from './cursorTranscriptUtils';
import { cursorSessions } from './cursorUtils';
import { conversationMessageCount, firstUserMessageText } from './outcomeUtils';
import { projectsFromSessions } from './projectSummaryUtils';
import { listTree } from './treeUtils';

import type {
  HistoryEntry,
  ProjectSummary,
  SessionSummary,
} from '../types';

interface CursorReference {
  readonly databasePath: string;
  readonly sessionId: string;
}

const databaseExtensions = new Set([
  '.db',
  '.sqlite',
  '.sqlite3',
  '.vscdb',
]);
const SQLITE_PREFIX = 'sqlite:';
const SCAN_DEPTH = 6;

const isCursorReference = (value: unknown): value is CursorReference => {
  return isObject(value) && hasString(value, 'databasePath') && hasString(value, 'sessionId');
};

export const encodeReference = (reference: CursorReference): string => {
  const json = JSON.stringify(reference);
  return `${SQLITE_PREFIX}${Buffer.from(json).toString('base64url')}`;
};

export const decodeReference = (filePath: string): CursorReference | undefined => {
  if (!filePath.startsWith(SQLITE_PREFIX)) {
    return undefined;
  }

  try {
    const slice = filePath.slice(SQLITE_PREFIX.length);
    const value: unknown = JSON.parse(Buffer.from(slice, 'base64url').toString());

    return isCursorReference(value) ? value : undefined;
  }
  catch {
    return undefined;
  }
};

const databaseFiles = async (root: string, depth: number): Promise<readonly string[]> => {
  const tree = (await listTree(root, depth));
  return tree
    .filter((filePath) => {
      const lowered = extname(filePath).toLowerCase();
      return databaseExtensions.has(lowered);
    });
};

const sessionsFromDatabase = async (databasePath: string): Promise<readonly SessionSummary[]> => {
  let database: DatabaseSync | undefined;

  try {
    const info = await stat(databasePath);

    database = new DatabaseSync(databasePath, { readOnly: true });

    return cursorSessions(database, databasePath, info.mtimeMs)
      .map((session) => {
        const preview = firstUserMessageText(session.entries);

        const entry: SessionSummary = {
          agent: 'cursor',
          actualSessionId: session.actualSessionId,
          id: `${basename(databasePath)}:${session.actualSessionId}`,
          filePath: encodeReference({
            databasePath,
            sessionId: session.actualSessionId,
          }),
          projectId: session.cwd,
          title: session.title,
          preview: preview == null ? undefined : humanPreview(preview, appConfig.previewLength),
          messageCount: conversationMessageCount(session.entries),
          firstTimestampMs: session.firstTimestampMs,
          lastTimestampMs: session.lastTimestampMs,
          modifiedMs: info.mtimeMs,
          sizeBytes: info.size,
          cwd: session.cwd,
        };
        return entry;
      });
  }
  catch {
    return [];
  }
  finally {
    database?.close();
  }
};

const scanCursorSessions = async (roots: readonly string[]): Promise<readonly SessionSummary[]> => {
  const databases = await Promise.all(roots
    .map((root) => {
      return databaseFiles(root, SCAN_DEPTH);
    }));
  const mapped = databases
    .flat()
    .map(sessionsFromDatabase);
  const [stored, transcripts] = await Promise.all([
    Promise.all(mapped),
    listCursorTranscripts(roots),
  ]);
  const sessions = stored.flat();
  const storedIds = new Set(sessions
    .map((session) => {
      return session.actualSessionId;
    }));

  const sessionSummaries: readonly SessionSummary[] = [
    ...sessions,
    ...transcripts
      .filter((session) => {
        return !storedIds.has(session.actualSessionId);
      }),
  ];
  return sessionSummaries;
};

export const listCursorProjects = async (
  roots: readonly string[],
): Promise<readonly ProjectSummary[]> => {
  const sessions = await scanCursorSessions(roots);
  return projectsFromSessions('cursor', sessions, (id, members) => {
    const value = {
      name: basename(id),
      actualPath: members[0]?.cwd,
    };
    return value;
  });
};

export const listCursorSessions = async (
  roots: readonly string[],
  projectId?: string,
): Promise<readonly SessionSummary[]> => {
  const rootsSessions = (await scanCursorSessions(roots));
  return rootsSessions
    .filter((session) => {
      return projectId == null || session.projectId === projectId;
    });
};

export const deleteCursorDatabaseSession = async (
  filePath: string,
  allowedRoots: readonly string[],
): Promise<void> => {
  const reference = decodeReference(filePath);

  if (reference == null) {
    throw new Error('This is not a usable session reference.');
  }

  const allowedRootsIn = await containedIn(allowedRoots, reference.databasePath);

  if (!allowedRootsIn) {
    throw new Error('The session database is outside its agent history directory.');
  }

  await stat(reference.databasePath);

  const database = new DatabaseSync(reference.databasePath);

  try {
    database.exec('BEGIN');

    database
      .prepare('DELETE FROM cursorDiskKV WHERE key = ?')
      .run(`composerData:${reference.sessionId}`);

    database
      .prepare('DELETE FROM cursorDiskKV WHERE key LIKE ?')
      .run(`bubbleId:${reference.sessionId}:%`);

    database.exec('COMMIT');
  }
  catch (error) {
    database.exec('ROLLBACK');

    throw error;
  }
  finally {
    database.close();
  }
};

export const loadCursorEntries = async (
  filePath: string,
  allowedRoots: readonly string[],
): Promise<readonly HistoryEntry[] | undefined> => {
  const reference = decodeReference(filePath);

  const allowedRootsIn = await containedIn(allowedRoots, reference?.databasePath ?? filePath);

  if (!allowedRootsIn) {
    return undefined;
  }

  if (reference == null) {
    return loadCursorTranscript(filePath);
  }

  let database: DatabaseSync | undefined;

  try {
    database = new DatabaseSync(reference.databasePath, { readOnly: true });

    const now = Date.now();
    return cursorSessions(database, reference.databasePath, now)
      .find((session) => {
        return session.actualSessionId === reference.sessionId;
      })?.entries;
  }
  catch {
    return undefined;
  }
  finally {
    database?.close();
  }
};
