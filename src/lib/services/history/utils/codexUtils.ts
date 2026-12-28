import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { sumBy } from 'es-toolkit';

import { maxOf } from '@utils/arrayUtils';

import { isCodexLine, parsedJson } from './codexPayloadUtils';
import { absorbCodexLine, type CodexScan } from './codexScanUtils';
import { type FileFacts, fileFactsStore } from './fileFactsUtils';
import { conversationMessageCount } from './outcomeUtils';

import type {
  HistoryEntry,
  ProjectSummary,
  SessionSummary,
} from '../types';

interface ParsedCodexSession {
  readonly actualSessionId: string;
  readonly cwd: string;
  readonly entries: readonly HistoryEntry[];
  readonly firstTimestampMs: number;
  readonly gitBranch: string | undefined;
  readonly lastTimestampMs: number;
  readonly title: string | undefined;
}

// What a listing needs to know about a rollout file. The turns themselves are
// deliberately absent: they are the large part, and only the viewer reads them.
interface CodexSessionFacts {
  readonly actualSessionId: string;
  readonly cwd: string;
  readonly title: string | undefined;
  readonly gitBranch: string | undefined;
  readonly turnCount: number;
  readonly messageCount: number;
  readonly firstTimestampMs: number;
  readonly lastTimestampMs: number;
}

interface CodexFileSession extends CodexSessionFacts, FileFacts {
  readonly filePath: string;
}

// Rollouts are one file per session, so this covers a long history of them.
const CACHED_SESSIONS = 2_048;

export const parseCodexHistory = (content: string): ParsedCodexSession => {
  const scan: CodexScan = {
    actualSessionId: '',
    cwd: '',
    fallbackCwd: '',
    entries: [],
    firstTimestampMs: Number.POSITIVE_INFINITY,
    lastTimestampMs: 0,
    model: undefined,
    title: undefined,
    gitBranch: undefined,
    pending: undefined,
    counter: 0,
  };

  for (const rawLine of content.split('\n')) {
    const parsed = parsedJson(rawLine);

    if (isCodexLine(parsed)) {
      absorbCodexLine(scan, parsed);
    }
  }

  const parsedCodexSession: ParsedCodexSession = {
    actualSessionId: scan.actualSessionId,
    cwd: scan.cwd || scan.fallbackCwd || 'unknown',
    entries: scan.entries,
    firstTimestampMs: Number.isFinite(scan.firstTimestampMs) ? scan.firstTimestampMs : 0,
    lastTimestampMs: scan.lastTimestampMs,
    title: scan.title,
    gitBranch: scan.gitBranch,
  };
  return parsedCodexSession;
};

const rolloutFiles = async (codexDir: string): Promise<readonly string[]> => {
  const files: string[] = [];

  const items = ['sessions', 'archived_sessions'];

  for (const folder of items) {
    const root = join(codexDir, folder);

    try {
      const dirents = await readdir(root, {
        recursive: true,
        withFileTypes: true,
      });

      for (const dirent of dirents) {
        if (dirent.isFile() && dirent.name.startsWith('rollout-') && dirent.name.endsWith('.jsonl')) {
          files.push(join(dirent.parentPath, dirent.name));
        }
      }
    }
    catch {
    }
  }

  return files;
};

const codexFacts = fileFactsStore<CodexSessionFacts>(CACHED_SESSIONS);

const fileSession = async (filePath: string): Promise<CodexFileSession | undefined> => {
  const facts = await codexFacts(filePath, (content) => {
    const parsed = parseCodexHistory(content);

    const value = {
      actualSessionId: parsed.actualSessionId,
      cwd: parsed.cwd,
      title: parsed.title,
      gitBranch: parsed.gitBranch,
      turnCount: parsed.entries.length,
      messageCount: conversationMessageCount(parsed.entries),
      firstTimestampMs: parsed.firstTimestampMs,
      lastTimestampMs: parsed.lastTimestampMs,
    };
    return value;
  });

  /* v8 ignore next 3 -- the file can disappear between the directory scan and the read */
  if (facts == null) {
    return undefined;
  }

  const codexFileSession: CodexFileSession | undefined = {
    ...facts,
    filePath,
  };
  return codexFileSession;
};

export const listCodexSessions = async (codexDir: string, projectId: string): Promise<readonly SessionSummary[]> => {
  const files = (await rolloutFiles(codexDir));
  const sessions = await Promise.all(files.map(fileSession));

  return sessions
    .flatMap((session) => {
      if (session?.cwd !== projectId || session.turnCount === 0) {
        return [];
      }

      const summary: SessionSummary = {
        agent: 'codex',
        actualSessionId: session.actualSessionId,
        id: session.filePath,
        filePath: session.filePath,
        projectId,
        title: session.title,
        messageCount: session.messageCount,
        firstTimestampMs: session.firstTimestampMs,
        lastTimestampMs: Math.max(session.lastTimestampMs, session.modifiedMs),
        modifiedMs: session.modifiedMs,
        sizeBytes: session.sizeBytes,
        cwd: session.cwd,
        gitBranch: session.gitBranch,
      };

      const pair = [summary];
      return pair;
    })
    .sort((left, right) => {
      return right.lastTimestampMs - left.lastTimestampMs;
    });
};

export const listCodexProjects = async (codexDir: string): Promise<readonly ProjectSummary[]> => {
  const files = (await rolloutFiles(codexDir));
  const sessions = await Promise.all(files.map(fileSession));
  const byCwd = new Map<string, CodexFileSession[]>();

  for (const session of sessions) {
    /* v8 ignore next -- only possible when a scanned file disappears before read */
    if (session == null) {
      continue;
    }

    if (session.turnCount > 0) {
      byCwd.set(session.cwd, [...(byCwd.get(session.cwd) ?? []), session]);
    }
  }

  const projectSummaries: readonly ProjectSummary[] = [...byCwd]
    .map(([cwd, projectSessions]) => {
      const project: ProjectSummary = {
        agent: 'codex',
        id: cwd,
        name: cwd === 'unknown' ? 'Unknown project' : basename(cwd),
        actualPath: cwd === 'unknown' ? undefined : cwd,
        sessionCount: projectSessions.length,
        messageCount: sumBy(projectSessions, (session) => {
          return session.messageCount;
        }),
        lastActivityMs: maxOf(projectSessions, (session) => {
          return Math.max(session.lastTimestampMs, session.modifiedMs);
        }),
      };

      return project;
    })
    .sort((left, right) => {
      return right.lastActivityMs - left.lastActivityMs;
    });
  return projectSummaries;
};
