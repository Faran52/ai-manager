import { createReadStream, type Dirent } from 'node:fs';
import {
  open,
  readdir,
  stat,
} from 'node:fs/promises';
import { basename, join } from 'node:path';

import { sumBy } from 'es-toolkit';

import { appConfig } from '@config/appConfig';

import { maxOf } from '@utils/arrayUtils';
import { parseJsonContainer, textAt } from '@utils/jsonUtils';
import { LruCache } from '@utils/lruCacheUtils';
import { createSharedLoad } from '@utils/sharedLoadUtils';
import { humanPreview, humanTitle } from '@utils/titleUtils';

import { parseHistoryLine } from '../../session/utils/parserUtils';
import {
  ANCHOR_BYTES,
  ASSISTANT_MARKER,
  BRANCH_PREFIX,
  CWD_PREFIX,
  JSONL_SUFFIX,
  NEWLINE,
  READ_BYTES,
  SIDECHAIN_MARKER,
  SUMMARY_MARKER,
  TIMESTAMP_PREFIX,
  TITLE_MARKER,
  USER_MARKER,
  UUID_PREFIX,
} from '../constants';

import { isConversationMessage } from './outcomeUtils';

import type { ProjectSummary, SessionSummary } from '../types';

interface SessionMeta {
  readonly customTitle?: string | undefined;
  readonly summary?: string | undefined;
  readonly preview?: string | undefined;
  readonly messageCount: number;
  readonly turnCount: number;
  readonly firstTimestampMs: number;
  readonly lastTimestampMs: number;
  readonly cwd?: string | undefined;
  readonly gitBranch?: string | undefined;
  readonly rootUuid?: string | undefined;
}

interface FileFacts {
  readonly mtimeMs: number;
  readonly sizeBytes: number;
}

interface MetaScan {
  messageCount: number;
  turnCount: number;
  firstTimestampMs: number;
  lastTimestampMs: number;
  summary?: string | undefined;
  customTitle?: string | undefined;
  preview?: string | undefined;
  cwd?: string | undefined;
  gitBranch?: string | undefined;
  rootUuid?: string | undefined;
}

// How far a transcript has been read, and the bytes just before that point.
interface ScanProgress {
  readonly scan: MetaScan;
  readonly offset: number;
  readonly anchor: Uint8Array;
}

interface CacheEntry {
  readonly facts: FileFacts;
  readonly meta: SessionMeta;
  readonly progress: ScanProgress;
}

interface ScanResult {
  readonly meta: SessionMeta;
  readonly progress: ScanProgress;
}

const MAX_CACHED = 512;
const cache = new LruCache<CacheEntry>(MAX_CACHED);
const shareMeta = createSharedLoad<SessionMeta | undefined>();

const nonEmpty = (value: string | undefined): string | undefined => {
  return value != null && value.length > 0 ? value : undefined;
};

const fallbackProjectName = (projectId: string): string => {
  const lastSegment = projectId
    .replace(/^-/, '')
    .split('-')
    .at(-1);

  return lastSegment != null && lastSegment.length > 0 ? lastSegment : projectId;
};

const fileFacts = async (filePath: string): Promise<FileFacts | undefined> => {
  try {
    const info = await stat(filePath);

    const facts: FileFacts | undefined = {
      mtimeMs: info.mtimeMs,
      sizeBytes: info.size,
    };
    return facts;
  }
  catch {
    return undefined;
  }
};

const quotedValue = (line: string, prefix: string): string | undefined => {
  const start = line.indexOf(prefix);

  if (start < 0) {
    return undefined;
  }

  const from = start + prefix.length;
  const end = line.indexOf('"', from);

  return end < 0 ? undefined : line.slice(from, end);
};

const newScan = (): MetaScan => {
  const metaScan: MetaScan = {
    messageCount: 0,
    turnCount: 0,
    firstTimestampMs: Number.POSITIVE_INFINITY,
    lastTimestampMs: 0,
  };
  return metaScan;
};

const updateStamps = (scan: MetaScan, rawLine: string): void => {
  const stampValue = quotedValue(rawLine, TIMESTAMP_PREFIX);

  if (stampValue == null) {
    return;
  }

  const stamp = Date.parse(stampValue);

  if (Number.isNaN(stamp)) {
    return;
  }

  scan.firstTimestampMs = Math.min(scan.firstTimestampMs, stamp);
  scan.lastTimestampMs = Math.max(scan.lastTimestampMs, stamp);
};

const titleFromLine = (rawLine: string): string | undefined => {
  const line = parseJsonContainer(rawLine);
  const title = textAt(line, 'customTitle');
  return humanTitle(title);
};

const isTurnLine = (rawLine: string): boolean => {
  return rawLine.includes(USER_MARKER) || rawLine.includes(ASSISTANT_MARKER);
};

const absorbLine = (scan: MetaScan, rawLine: string): void => {
  if (rawLine.length === 0) {
    return;
  }

  updateStamps(scan, rawLine);
  scan.cwd ??= quotedValue(rawLine, CWD_PREFIX);
  scan.rootUuid ??= quotedValue(rawLine, UUID_PREFIX);
  // The last branch named is the one the session ended on: a session that started
  // on main and moved onto a feature branch belongs to the feature branch.
  const value = quotedValue(rawLine, BRANCH_PREFIX);
  scan.gitBranch = nonEmpty(value) ?? scan.gitBranch;

  if (rawLine.includes(SUMMARY_MARKER)) {
    const entry = parseHistoryLine(rawLine);

    if (entry?.kind === 'summary') {
      scan.summary = humanTitle(entry.text);
    }

    return;
  }

  if (rawLine.includes(TITLE_MARKER)) {
    scan.customTitle ??= titleFromLine(rawLine);
    return;
  }

  if (!isTurnLine(rawLine) || rawLine.includes(SIDECHAIN_MARKER)) {
    return;
  }

  scan.turnCount += 1;
  const entry = parseHistoryLine(rawLine);

  if (entry != null && isConversationMessage(entry)) {
    scan.messageCount += 1;
  }

  if (scan.preview == null && rawLine.includes(USER_MARKER)) {
    scan.preview = genuineUserPreview(rawLine);
  }
};

const metaOf = (scan: MetaScan): SessionMeta => {
  const sessionMeta: SessionMeta = {
    customTitle: scan.customTitle,
    summary: scan.summary,
    preview: scan.preview,
    messageCount: scan.messageCount,
    turnCount: scan.turnCount,
    firstTimestampMs: Number.isFinite(scan.firstTimestampMs) ? scan.firstTimestampMs : 0,
    lastTimestampMs: scan.lastTimestampMs,
    cwd: nonEmpty(scan.cwd),
    gitBranch: scan.gitBranch,
    rootUuid: scan.rootUuid,
  };
  return sessionMeta;
};

const genuineUserPreview = (rawLine: string): string | undefined => {
  const entry = parseHistoryLine(rawLine);

  if (entry?.kind !== 'user' || entry.meta || entry.command != null) {
    return undefined;
  }

  const text = entry.text.trim();

  if (text.length === 0 || text.startsWith('<') || text.startsWith('/') || text.startsWith('!')) {
    return undefined;
  }

  const replaced = text.replace(/\s+/gu, ' ');
  return humanPreview(replaced, appConfig.previewLength);
};

// A transcript only grows at its end, so matching bytes there mean the rest was already read.
const canResume = async (filePath: string, progress: ScanProgress): Promise<boolean> => {
  const { anchor, offset } = progress;
  const handle = await open(filePath);

  try {
    const room = Buffer.alloc(anchor.length);
    await handle.read(room, 0, anchor.length, offset - anchor.length);
    return room.equals(anchor);
  }
  finally {
    await handle.close();
  }
};

const scanFrom = async (filePath: string, from?: ScanProgress): Promise<ScanResult> => {
  const scan: MetaScan = from == null ? newScan() : { ...from.scan };
  let offset = from?.offset ?? 0;
  let anchor = from?.anchor ?? new Uint8Array();
  let pending: Buffer = Buffer.alloc(0);

  const chunks: AsyncIterable<Buffer> = createReadStream(filePath, {
    start: offset,
    highWaterMark: READ_BYTES,
  });

  for await (const chunk of chunks) {
    const bytes = Buffer.concat([pending, chunk]);
    let lineStart = 0;
    let lineEnd = bytes.indexOf(NEWLINE);

    while (lineEnd >= 0) {
      const rawLine = bytes.toString('utf8', lineStart, lineEnd);

      absorbLine(scan, rawLine);
      lineStart = lineEnd + 1;
      lineEnd = bytes.indexOf(NEWLINE, lineStart);
    }

    if (lineStart > 0) {
      offset += lineStart;
      const anchorStart = Math.max(0, lineStart - ANCHOR_BYTES);
      const beforeStop = bytes.subarray(anchorStart, lineStart);

      // A copy of its own, since a view would keep the whole chunk.
      anchor = new Uint8Array(beforeStop);
    }

    pending = bytes.subarray(lineStart);
  }

  // The last line may still be being written, so it counts now and is read again next time.
  const shown = { ...scan };

  const lastLine = pending.toString('utf8');

  absorbLine(shown, lastLine);

  // Cloned because a slice of a line would keep the whole line in memory for as long as it is cached.
  const result: ScanResult = structuredClone({
    meta: metaOf(shown),
    progress: {
      scan,
      offset,
      anchor,
    },
  });
  return result;
};

const readSessionMeta = async (filePath: string): Promise<SessionMeta | undefined> => {
  const facts = await fileFacts(filePath);

  if (facts == null) {
    return undefined;
  }

  const cached: CacheEntry | undefined = cache.get(filePath);

  if (cached?.facts.mtimeMs === facts.mtimeMs && cached.facts.sizeBytes === facts.sizeBytes) {
    return cached.meta;
  }

  try {
    const grown = cached != null && facts.sizeBytes > cached.facts.sizeBytes;
    const resumable = grown && await canResume(filePath, cached.progress);
    const resumed = resumable ? cached.progress : undefined;
    const { meta, progress } = await scanFrom(filePath, resumed);

    cache.set(filePath, {
      facts,
      meta,
      progress,
    });

    return meta;
  }
  catch {
    return undefined;
  }
};

const sessionMetaFor = (filePath: string): Promise<SessionMeta | undefined> => {
  return shareMeta(filePath, () => {
    return readSessionMeta(filePath);
  });
};

export const listSessions = async (
  claudeDir: string,
  projectId: string,
): Promise<readonly SessionSummary[]> => {
  const projectDir = join(claudeDir, 'projects', projectId);
  const summaries: SessionSummary[] = [];

  let files: readonly string[] = [];

  try {
    files = await readdir(projectDir);
  }
  catch {
    return summaries;
  }

  for (const fileName of files) {
    if (!fileName.endsWith(JSONL_SUFFIX)) {
      continue;
    }

    const filePath = join(projectDir, fileName);
    const meta = await sessionMetaFor(filePath);
    const facts = await fileFacts(filePath);

    if (meta == null || facts == null || meta.turnCount === 0) {
      continue;
    }

    summaries.push({
      agent: 'claude',
      actualSessionId: fileName.slice(0, -JSONL_SUFFIX.length),
      id: fileName.slice(0, -JSONL_SUFFIX.length),
      filePath,
      projectId,
      title: meta.customTitle,
      summary: meta.summary,
      preview: meta.preview,
      messageCount: meta.messageCount,
      firstTimestampMs: meta.firstTimestampMs,
      lastTimestampMs: Math.max(meta.lastTimestampMs, facts.mtimeMs),
      modifiedMs: facts.mtimeMs,
      sizeBytes: facts.sizeBytes,
      cwd: meta.cwd,
      gitBranch: meta.gitBranch,
      rootUuid: meta.rootUuid,
    });
  }

  return summaries
    .sort((left, right) => {
      return right.lastTimestampMs - left.lastTimestampMs;
    });
};

export const listProjects = async (claudeDir: string): Promise<readonly ProjectSummary[]> => {
  const projectsDir = join(claudeDir, 'projects');
  const summaries: ProjectSummary[] = [];

  let dirents: Dirent[] = [];

  try {
    dirents = await readdir(projectsDir, { withFileTypes: true });
  }
  catch {
    return summaries;
  }

  const projectIds = dirents
    .filter((dirent) => {
      return dirent.isDirectory();
    })
    .map((dirent) => {
      return dirent.name;
    });

  for (const projectId of projectIds) {
    const sessions = await listSessions(claudeDir, projectId);

    if (sessions.length === 0) {
      continue;
    }

    const actualPath = sessions
      .find((session) => {
        return session.cwd != null;
      })?.cwd;

    summaries.push({
      agent: 'claude',
      id: projectId,
      name: actualPath != null ? basename(actualPath) : fallbackProjectName(projectId),
      actualPath,
      sessionCount: sessions.length,
      messageCount: sumBy(sessions, (session) => {
        return session.messageCount;
      }),
      lastActivityMs: maxOf(sessions, (session) => {
        return session.lastTimestampMs;
      }),
    });
  }

  return summaries
    .sort((left, right) => {
      return right.lastActivityMs - left.lastActivityMs;
    });
};
