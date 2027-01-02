import { existsSync } from 'node:fs';
import {
  appendFile,
  lstat,
  realpath,
  rm,
  stat,
} from 'node:fs/promises';
import {
  basename,
  dirname,
  extname,
  join,
  relative,
} from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import {
  compact,
  filterAsync,
  partition,
} from 'es-toolkit';

import {
  type AgentId,
  agentOption,
  usesClaudeStore,
} from '@config/agents';

import { SECOND_MS } from '@lib/utils/formatUtils';
import { containedIn } from '@utils/pathUtils';

import {
  type AgentRoots,
  listAgentSessions,
  pathsFor,
} from '../../agents/agentsService';
import { decodeReference } from '../../history/utils/cursorStoreUtils';
import { forgetSessionPrompts } from '../../prompts/promptsService';

import {
  type CodexChat,
  deleteCodexThreads,
  hasCodexTranscript,
} from './codexDeleteUtils';
import {
  cursorChatCopies,
  type CursorDeletion,
  deleteCursorChats,
} from './cursorDeleteUtils';
import { type ListProcesses, processesOn } from './cursorProcessUtils';

export interface SessionMutationTarget {
  readonly agent: AgentId;
  readonly filePath: string;
  readonly actualSessionId: string;
}

export interface ProjectMutationTarget {
  readonly agent: AgentId;
  readonly projectId: string;
}

const SESSION_EXTENSIONS = new Set([
  '.json',
  '.jsonl',
  '.md',
  '.ndjson',
  '.txt',
]);

const OUTSIDE = 'The session path is outside its agent history directory.';

const MAX_TITLE = 200;

const safeSessionPath = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
  wantFile: boolean,
): Promise<string> => {
  const [sessionPath, facts] = await Promise.all([realpath(target.filePath), lstat(target.filePath)]);

  if (facts.isSymbolicLink() || (wantFile && !facts.isFile())) {
    throw new Error(OUTSIDE);
  }

  const allowedRoots = pathsFor(roots, target.agent);
  const isContained = await containedIn(allowedRoots, sessionPath);

  if (!isContained) {
    throw new Error(OUTSIDE);
  }

  return sessionPath;
};

const safeSessionFile = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
  extensions: ReadonlySet<string> = SESSION_EXTENSIONS,
): Promise<string> => {
  const lowered = extname(target.filePath).toLowerCase();

  if (!extensions.has(lowered)) {
    throw new Error('That file is not a transcript this agent stores.');
  }

  return safeSessionPath(roots, target, true);
};

// Which file the reader opens differs per agent; the folder carries the id.
const safeSessionDirectory = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
): Promise<string> => {
  let current = await safeSessionPath(roots, target, false);

  while (basename(current) !== target.actualSessionId) {
    const parent = dirname(current);

    if (parent === current) {
      throw new Error('No session folder above that path carries the session id.');
    }

    current = parent;
  }

  const folderFacts = await stat(current);

  if (!folderFacts.isDirectory()) {
    throw new Error(OUTSIDE);
  }

  const allowedRoots = pathsFor(roots, target.agent);
  const isContained = await containedIn(allowedRoots, current);

  if (!isContained) {
    throw new Error(OUTSIDE);
  }

  return current;
};

const codexDatabase = (roots: AgentRoots): DatabaseSync => {
  const path = join(roots.codex[0], 'state_5.sqlite');
  return new DatabaseSync(path);
};

export const renameSession = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
  rawTitle: string,
): Promise<void> => {
  const title = rawTitle.trim();

  if (!agentOption(target.agent).canRename) {
    throw new Error('This agent does not support renaming a session.');
  }

  if (title.length === 0 || title.length > MAX_TITLE || /[\n\r]/u.test(title)) {
    throw new Error('Enter a title between 1 and 200 characters.');
  }

  await safeSessionFile(roots, target, new Set(['.jsonl']));

  if (target.agent === 'codex') {
    const database = codexDatabase(roots);

    try {
      database
        .prepare('UPDATE threads SET name = ?, title = ?, updated_at = ? WHERE id = ?')
        .run(title, title, Math.floor(Date.now() / SECOND_MS), target.actualSessionId);
    }
    finally {
      database.close();
    }

    return;
  }

  const line = JSON.stringify({
    type: 'custom-title',
    customTitle: title,
    sessionId: target.actualSessionId,
  });

  await appendFile(target.filePath, `\n${line}\n`, 'utf8');
};

const deleteCodexSessions = async (
  roots: AgentRoots,
  targets: readonly SessionMutationTarget[],
): Promise<void> => {
  const chats = await Promise.all(targets
    .map(async (target) => {
      const filePath = await safeSessionFile(roots, target);
      const chat: CodexChat = {
        filePath,
        threadId: target.actualSessionId,
      };
      return chat;
    }));

  for (const root of pathsFor(roots, 'codex')) {
    const owned = await filterAsync(chats, (chat) => {
      return containedIn([root], chat.filePath);
    });

    if (owned.length > 0) {
      const codexHome = await realpath(root);
      await deleteCodexThreads(codexHome, owned);
    }
  }
};

// Codex deletes a sub-chat with its parent, so a bulk deletion can meet one already gone.
const isCodexSessionGone = async (roots: AgentRoots, target: SessionMutationTarget): Promise<boolean> => {
  if (existsSync(target.filePath)) {
    return false;
  }

  const found = await Promise.all(pathsFor(roots, 'codex')
    .map((root) => {
      return hasCodexTranscript(root, target.actualSessionId);
    }));

  return !found.includes(true);
};

const cursorDatabaseOf = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
): Promise<string | undefined> => {
  const reference = decodeReference(target.filePath);

  if (reference == null) {
    const composerIds = new Set([target.actualSessionId]);
    const copies = await cursorChatCopies(pathsFor(roots, 'cursor'), composerIds);

    // A sub-chat goes with its parent, so a bulk deletion can meet one already gone.
    if (existsSync(target.filePath) || copies.length > 0) {
      await safeSessionDirectory(roots, target);
    }

    return undefined;
  }

  const isContained = await containedIn(pathsFor(roots, 'cursor'), reference.databasePath);

  if (!isContained) {
    throw new Error('The session database is outside its agent history directory.');
  }

  return reference.databasePath;
};

const deleteCursorSessions = async (
  roots: AgentRoots,
  targets: readonly SessionMutationTarget[],
  listProcesses: ListProcesses,
): Promise<void> => {
  const databasePaths = await Promise.all(targets
    .map((target) => {
      return cursorDatabaseOf(roots, target);
    }));
  const deletion: CursorDeletion = {
    roots: pathsFor(roots, 'cursor'),
    databasePaths: compact(databasePaths),
    composerIds: targets
      .map((target) => {
        return decodeReference(target.filePath)?.sessionId ?? target.actualSessionId;
      }),
  };

  await deleteCursorChats(deletion, listProcesses);
};

const deleteSessionFiles = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
  home?: string,
): Promise<void> => {
  // Deleted from elsewhere since the window listed it, which is what was asked for.
  if (!existsSync(target.filePath)) {
    return;
  }

  if (agentOption(target.agent).artifact !== 'file') {
    const sessionDirectory = await safeSessionDirectory(roots, target);
    await rm(sessionDirectory, { recursive: true });

    return;
  }

  const sessionFile = await safeSessionFile(roots, target);

  await rm(sessionFile);

  // Pi files a session's subagents in a folder that carries the session file's name.
  if (target.agent === 'pi' || target.agent === 'ompi') {
    await rm(sessionFile.slice(0, -extname(sessionFile).length), {
      recursive: true,
      force: true,
    });
  }

  // Only Claude Code keeps a prompt record, and only its own sessions appear in it.
  if (target.agent === 'claude') {
    await forgetSessionPrompts(target.actualSessionId, home);
  }
};

// Deletion is permanent everywhere: the confirmation dialog is the safety net.
export const deleteSessions = async (
  roots: AgentRoots,
  targets: readonly SessionMutationTarget[],
  home?: string,
  listProcesses: ListProcesses = processesOn(process.platform),
): Promise<void> => {
  const [codex, notCodex] = partition(targets, (target) => {
    return target.agent === 'codex';
  });
  const [cursor, others] = partition(notCodex, (target) => {
    return target.agent === 'cursor';
  });
  const codexLeft = await filterAsync(codex, async (target) => {
    const isGone = await isCodexSessionGone(roots, target);
    return !isGone;
  });

  // Codex and Cursor chats depend on each other, so each agent judges its whole selection at once.
  await deleteCodexSessions(roots, codexLeft);

  if (cursor.length > 0) {
    await deleteCursorSessions(roots, cursor, listProcesses);
  }

  // Sequential, so a failure stops the rest.
  for (const target of others) {
    await deleteSessionFiles(roots, target, home);
  }
};

const deleteProjectFolder = async (
  roots: AgentRoots,
  target: ProjectMutationTarget,
): Promise<void> => {
  const [root] = pathsFor(roots, target.agent);

  if (root == null) {
    throw new Error('This agent has no history directory on this machine.');
  }

  const projectsDir = join(root, 'projects');
  const requestedPath = join(projectsDir, target.projectId);
  const [
    rootPath,
    projectPath,
    facts,
  ] = await Promise.all([
    realpath(projectsDir),
    realpath(requestedPath),
    lstat(requestedPath),
  ]);
  const nestedPath = relative(rootPath, projectPath);

  if (facts.isSymbolicLink() || !facts.isDirectory() || nestedPath.startsWith('..') || nestedPath === '') {
    throw new Error('The project history folder is outside the agent history directory.');
  }

  await rm(projectPath, { recursive: true });
};

export const deleteProject = async (
  roots: AgentRoots,
  target: ProjectMutationTarget,
  listProcesses: ListProcesses = processesOn(process.platform),
): Promise<void> => {
  if (usesClaudeStore(target.agent)) {
    await deleteProjectFolder(roots, target);

    return;
  }

  const agentSessions = await listAgentSessions(roots, target.agent, target.projectId);
  const targets = agentSessions
    .map((session) => {
      const mutation: SessionMutationTarget = {
        agent: target.agent,
        filePath: session.filePath,
        actualSessionId: session.actualSessionId,
      };
      return mutation;
    });

  await deleteSessions(roots, targets, undefined, listProcesses);
};
