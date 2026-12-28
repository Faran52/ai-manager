/*
 * Antigravity desktop, reverse engineered rather than documented. The .pb
 * carries its tool phrases as printable bytes, so blanking the unprintable
 * reads them without a schema. No transcript exists: only session artifacts.
 */
import {
  readdir,
  readFile,
  stat,
} from 'node:fs/promises';
import { basename, join } from 'node:path';

import { sumBy } from 'es-toolkit';

import { appConfig } from '@config/appConfig';

import { maxOf } from '@utils/arrayUtils';
import { isJsonObject, parseJsonContainer } from '@utils/jsonUtils';
import { humanPreview } from '@utils/titleUtils';

import {
  ANTIGRAVITY_ARTIFACTS,
  ANTIGRAVITY_BRAIN,
  ANTIGRAVITY_CONVERSATIONS,
  ANTIGRAVITY_KEPT,
  ANTIGRAVITY_MANIFEST,
  ANTIGRAVITY_PRINTABLE_MAX,
  ANTIGRAVITY_PRINTABLE_MIN,
  ANTIGRAVITY_SPACE,
  ANTIGRAVITY_TASK,
  ANTIGRAVITY_TOOL_PHRASES,
  ANTIGRAVITY_UNPLACED,
} from '../constants';

import { conversationMessageCount } from './outcomeUtils';
import { namedByFolder, projectsFromSessions } from './projectSummaryUtils';

import type { AgentId } from '@config/agents';
import type {
  AssistantBlock,
  HistoryEntry,
  ProjectSummary,
  SessionSummary,
} from '../types';

interface DesktopSession {
  readonly id: string;
  readonly dir: string;
  readonly entries: readonly HistoryEntry[];
  readonly title: string | undefined;
  readonly preview: string;
  readonly timestampMs: number;
  readonly sizeBytes: number;
  readonly workspace: string | undefined;
}

interface Artifact {
  readonly name: string;
  readonly text: string;
  readonly modifiedMs: number;
}

const readable = (bytes: Uint8Array): string => {
  const cleaned = bytes
    .map((byte) => {
      const printable = byte >= ANTIGRAVITY_PRINTABLE_MIN && byte <= ANTIGRAVITY_PRINTABLE_MAX;

      return printable || ANTIGRAVITY_KEPT.has(byte) ? byte : ANTIGRAVITY_SPACE;
    });

  return Buffer.from(cleaned)
    .toString('latin1')
    .toLowerCase();
};

const occurrences = (text: string, phrase: string): number => {
  return text.split(phrase).length - 1;
};

const toolBlocks = async (root: string, id: string): Promise<readonly AssistantBlock[]> => {
  try {
    const file = await readFile(join(root, ANTIGRAVITY_CONVERSATIONS, `${id}.pb`));
    const text = readable(file);

    return ANTIGRAVITY_TOOL_PHRASES
      .flatMap(([phrase, name]) => {
        return Array.from({ length: occurrences(text, phrase) }, (_unused, index) => {
          const entry = {
            blockType: 'tool-use',
            call: {
              id: `${id}-${name}-${String(index)}`,
              name,
              input: {
                kind: 'generic',
                title: name,
                rows: [],
              },
            },
          } satisfies AssistantBlock;
          return entry;
        });
      });
  }
  catch {
    return [];
  }
};

const headingOf = (text: string): string | undefined => {
  for (const line of text.split('\n')) {
    const trimmed = line.trim();

    if (trimmed.startsWith('#')) {
      const heading = trimmed
        .replace(/^#+/, '')
        .trim();

      if (heading.length > 0) {
        return heading;
      }
    }
  }

  return undefined;
};

const artifactsOf = async (dir: string): Promise<readonly Artifact[]> => {
  const read = await Promise.all(ANTIGRAVITY_ARTIFACTS
    .map(async (name) => {
      try {
        const path = join(dir, name);
        const [text, info] = await Promise.all([readFile(path, 'utf8'), stat(path)]);
        const trimmed = text.trim();

        const entry = trimmed.length === 0
          ? undefined
          : {
              name,
              text: trimmed,
              modifiedMs: info.mtimeMs,
            };
        return entry;
      }
      catch {
        return undefined;
      }
    }));

  return read
    .filter((artifact): artifact is Artifact => {
      return artifact != null;
    });
};

const workspaceOf = async (dir: string): Promise<string | undefined> => {
  try {
    const file = await readFile(join(dir, ANTIGRAVITY_MANIFEST), 'utf8');
    const parsed = parseJsonContainer(file);
    const workspace = isJsonObject(parsed) ? parsed.workspace ?? parsed.workspacePath : undefined;

    return typeof workspace === 'string' && workspace.length > 0 ? workspace : undefined;
  }
  catch {
    return undefined;
  }
};

/*
 * The task is what the user asked for and the rest is what the agent produced,
 * which is the only division the artifacts support.
 */
const entriesOf = (
  id: string,
  artifacts: readonly Artifact[],
  tools: readonly AssistantBlock[],
  timestampMs: number,
): readonly HistoryEntry[] => {
  const timestamp = new Date(timestampMs).toISOString();
  const task = artifacts
    .find((artifact) => {
      return artifact.name === ANTIGRAVITY_TASK;
    });
  const produced = artifacts
    .filter((artifact) => {
      return artifact.name !== ANTIGRAVITY_TASK;
    });
  const blocks: readonly AssistantBlock[] = [
    ...produced
      .map((artifact) => {
        const entry = {
          blockType: 'text',
          text: artifact.text,
        } satisfies AssistantBlock;
        return entry;
      }),
    ...tools,
  ];

  const historyEntries: readonly HistoryEntry[] = [
    ...(task == null
      ? []
      : [{
          kind: 'user',
          uuid: `${id}-task`,
          timestamp,
          sidechain: false,
          meta: false,
          text: task.text,
          outcomes: [],
        } satisfies HistoryEntry]),
    ...(blocks.length === 0
      ? []
      : [{
          kind: 'assistant',
          uuid: `${id}-work`,
          timestamp,
          sidechain: false,
          blocks,
        } satisfies HistoryEntry]),
  ];
  return historyEntries;
};

const sessionOf = async (root: string, id: string): Promise<DesktopSession | undefined> => {
  const dir = join(root, ANTIGRAVITY_BRAIN, id);
  const [
    artifacts,
    tools,
    workspace,
  ] = await Promise.all([
    artifactsOf(dir),
    toolBlocks(root, id),
    workspaceOf(dir),
  ]);

  if (artifacts.length === 0) {
    return undefined;
  }

  // An artifact is written when the session does the work, so the newest is its clock.
  const timestampMs = maxOf(artifacts, (artifact) => {
    return artifact.modifiedMs;
  });
  const entries = entriesOf(id, artifacts, tools, timestampMs);

  const desktopSession: DesktopSession | undefined = {
    id,
    dir,
    entries,
    title: artifacts
      .reduce<string | undefined>((found, artifact) => {
        return found ?? headingOf(artifact.text);
      }, undefined),
    preview: artifacts
      .map((artifact) => {
        return artifact.text;
      })
      .join('\n\n'),
    timestampMs,
    sizeBytes: sumBy(artifacts, (artifact) => {
      return artifact.text.length;
    }),
    workspace,
  };
  return desktopSession;
};

const scan = async (roots: readonly string[]): Promise<readonly DesktopSession[]> => {
  const found = await Promise.all(roots
    .map(async (root) => {
      try {
        const dirs = await readdir(join(root, ANTIGRAVITY_BRAIN), { withFileTypes: true });

        return await Promise.all(dirs
          .filter((dir) => {
            return dir.isDirectory();
          })
          .map(async (dir) => {
            return sessionOf(root, dir.name);
          }));
      }
      catch {
        return [];
      }
    }));

  return found
    .flat()
    .filter((session): session is DesktopSession => {
      return session != null;
    });
};

const projectIdOf = (session: DesktopSession): string => {
  return session.workspace ?? ANTIGRAVITY_UNPLACED;
};

export const listAntigravityDesktopSessions = async (
  agent: AgentId,
  roots: readonly string[],
  projectId?: string,
): Promise<readonly SessionSummary[]> => {
  const sessions = await scan(roots);

  return sessions
    .filter((session) => {
      return projectId == null || projectIdOf(session) === projectId;
    })
    .map((session) => {
      const entry = {
        agent,
        id: session.id,
        actualSessionId: session.id,
        filePath: session.dir,
        projectId: projectIdOf(session),
        title: session.title,
        preview: humanPreview(session.preview, appConfig.previewLength),
        messageCount: conversationMessageCount(session.entries),
        firstTimestampMs: session.timestampMs,
        lastTimestampMs: session.timestampMs,
        modifiedMs: session.timestampMs,
        sizeBytes: session.sizeBytes,
        cwd: session.workspace,
      } satisfies SessionSummary;
      return entry;
    });
};

export const listAntigravityDesktopProjects = async (
  agent: AgentId,
  roots: readonly string[],
): Promise<readonly ProjectSummary[]> => {
  const sessions = await listAntigravityDesktopSessions(agent, roots);

  const describe = namedByFolder('Unplaced conversations');
  return projectsFromSessions(agent, sessions, describe);
};

// A desktop session is a directory of artifacts, where a CLI session is one file.
export const loadAntigravityDesktopEntries = async (
  dirPath: string,
): Promise<readonly HistoryEntry[] | undefined> => {
  try {
    const dirPathStat = (await stat(dirPath));

    if (!dirPathStat.isDirectory()) {
      return undefined;
    }
  }
  catch {
    return undefined;
  }

  // Artifacts are what makes a session, so one that reads at all has entries.
  const session = (await sessionOf(join(dirPath, '..', '..'), basename(dirPath)));
  return session?.entries;
};
