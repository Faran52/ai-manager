import { stat } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { appConfig } from '@config/appConfig';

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
} from '@services/history/types';

interface CursorReference {
  readonly databasePath: string;
  readonly sessionId: string;
}

const databaseExtensions = new Set(['.db', '.sqlite', '.sqlite3', '.vscdb']);
const SQLITE_PREFIX = 'sqlite:';
const isCursorReference = (value: unknown): value is CursorReference => {
  return typeof value === 'object'
    && value !== null
    && 'databasePath' in value
    && typeof value.databasePath === 'string'
    && 'sessionId' in value
    && typeof value.sessionId === 'string';
};

export const encodeReference = (reference: CursorReference): string => {
  return `${SQLITE_PREFIX}${Buffer.from(JSON.stringify(reference)).toString('base64url')}`;
};

export const decodeReference = (filePath: string): CursorReference | undefined => {
  if (!filePath.startsWith(SQLITE_PREFIX)) {
    return undefined;
  }

  try {
    const value: unknown = JSON.parse(Buffer.from(filePath.slice(SQLITE_PREFIX.length), 'base64url').toString());

    return isCursorReference(value) ? value : undefined;
  }
  catch {
    return undefined;
  }
};

const databaseFiles = async (root: string, depth: number): Promise<readonly string[]> => {
  return (await listTree(root, depth)).filter((filePath) => {
    return databaseExtensions.has(extname(filePath).toLowerCase());
  });
};

const sessionsFromDatabase = async (databasePath: string): Promise<readonly SessionSummary[]> => {
  let database: DatabaseSync | undefined;

  try {
    const info = await stat(databasePath);

    database = new DatabaseSync(databasePath, { readOnly: true });

    return cursorSessions(database, databasePath, info.mtimeMs).map((session) => {
      const preview = firstUserMessageText(session.entries);

      return {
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
  const databases = await Promise.all(roots.map((root) => {
    return databaseFiles(root, 6);
  }));
  const [stored, transcripts] = await Promise.all([
    Promise.all(databases.flat().map(sessionsFromDatabase)),
    listCursorTranscripts(roots),
  ]);
  const sessions = stored.flat();
  const storedIds = new Set(sessions.map((session) => {
    return session.actualSessionId;
  }));

  return [
    ...sessions,
    ...transcripts.filter((session) => {
      return !storedIds.has(session.actualSessionId);
    }),
  ];
};

export const listCursorProjects = async (
  roots: readonly string[],
): Promise<readonly ProjectSummary[]> => {
  return projectsFromSessions('cursor', await scanCursorSessions(roots), (id, members) => {
    return {
      name: basename(id),
      actualPath: members[0]?.cwd,
    };
  });
};

export const listCursorSessions = async (
  roots: readonly string[],
  projectId?: string,
): Promise<readonly SessionSummary[]> => {
  return (await scanCursorSessions(roots)).filter((session) => {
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

  if (!await containedIn(allowedRoots, reference.databasePath)) {
    throw new Error('The session database is outside its agent history directory.');
  }

  await stat(reference.databasePath);

  const database = new DatabaseSync(reference.databasePath);

  try {
    database.exec('BEGIN');
    database.prepare('DELETE FROM cursorDiskKV WHERE key = ?').run(`composerData:${reference.sessionId}`);
    database.prepare('DELETE FROM cursorDiskKV WHERE key LIKE ?').run(`bubbleId:${reference.sessionId}:%`);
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

  if (!await containedIn(allowedRoots, reference?.databasePath ?? filePath)) {
    return undefined;
  }

  if (reference == null) {
    return loadCursorTranscript(filePath);
  }

  let database: DatabaseSync | undefined;

  try {
    database = new DatabaseSync(reference.databasePath, { readOnly: true });

    return cursorSessions(database, reference.databasePath, Date.now()).find((session) => {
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
