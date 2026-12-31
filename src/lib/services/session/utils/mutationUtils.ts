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
import { decodeReference, deleteCursorDatabaseSession } from '../../history/utils/cursorStoreUtils';
import { forgetSessionPrompts } from '../../prompts/promptsService';

import { deleteCodexThread } from './codexDeleteUtils';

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

// Deletion is permanent everywhere: the confirmation dialog is the safety net.
export const deleteSession = async (
  roots: AgentRoots,
  target: SessionMutationTarget,
  home?: string,
): Promise<void> => {
  const option = agentOption(target.agent);

  if (decodeReference(target.filePath) != null) {
    await deleteCursorDatabaseSession(target.filePath, pathsFor(roots, target.agent));

    return;
  }

  if (option.artifact !== 'file') {
    const sessionDirectory = await safeSessionDirectory(roots, target);
    await rm(sessionDirectory, { recursive: true });

    return;
  }

  const sessionFile = await safeSessionFile(roots, target);

  if (target.agent === 'codex') {
    for (const root of pathsFor(roots, 'codex')) {
      const isOwner = await containedIn([root], sessionFile);

      if (isOwner) {
        const codexHome = await realpath(root);
        await deleteCodexThread(codexHome, sessionFile, target.actualSessionId);
      }
    }

    return;
  }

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
): Promise<void> => {
  if (usesClaudeStore(target.agent)) {
    await deleteProjectFolder(roots, target);

    return;
  }

  // Sequential: a shared store takes one writer at a time.
  const agentSessions = await listAgentSessions(roots, target.agent, target.projectId);

  for (const session of agentSessions) {
    await deleteSession(roots, {
      agent: target.agent,
      filePath: session.filePath,
      actualSessionId: session.actualSessionId,
    });
  }
};
