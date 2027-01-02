import { existsSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  basename,
  dirname,
  join,
} from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import {
  describe,
  expect,
  onTestFinished,
  test,
  vi,
} from 'vitest';

import {
  type AgentRoots,
  resolveAgentPaths,
} from '../../agents/agentsService';
import { encodeReference } from '../../history/utils/cursorStoreUtils';

import {
  deleteProject,
  deleteSessions,
  renameSession,
  type SessionMutationTarget,
} from './mutationUtils';

import type { JsonObject } from '@lib/utils/jsonUtils';
import type { BinaryRunResult } from '../../agents/utils/binaryUtils';
import type { ListProcesses } from './cursorProcessUtils';

interface MutationFixtures {
  readonly roots: AgentRoots;
  readonly claudeFile: string;
  readonly codexFile: string;
}

interface AntigravityFixture {
  readonly roots: AgentRoots;
  readonly conversationDir: string;
  readonly transcript: string;
}

interface StoreFixture {
  readonly roots: AgentRoots;
  readonly databasePath: string;
}

type ChainFile = keyof Awaited<ReturnType<typeof codexChain>>['files'];

const deleteSession = (
  roots: AgentRoots,
  target: SessionMutationTarget,
  home?: string,
  listProcesses?: ListProcesses,
): Promise<void> => {
  return deleteSessions(roots, [target], home, listProcesses);
};

/*
 * Every case builds a real temp tree and a real SQLite file, so on a busy machine
 * one can pass the 5s default on IO alone. Raised for this file only.
 */
vi.setConfig({ testTimeout: 30_000 });

const temporaryFolder = async (prefix: string): Promise<string> => {
  const temporary = tmpdir();
  const folder = await mkdtemp(join(temporary, prefix));

  onTestFinished(() => {
    return rm(folder, {
      recursive: true,
      force: true,
    });
  });

  return folder;
};

const noCursor: ListProcesses = () => {
  const result: BinaryRunResult = {
    ok: true,
    output: '/sbin/launchd',
  };
  return Promise.resolve(result);
};

const rootsWithFiles = async (): Promise<MutationFixtures> => {
  const claude = await temporaryFolder('mutations-claude-');
  const codex = await temporaryFolder('mutations-codex-');
  const claudeFile = join(claude, 'projects', 'p', 's.jsonl');
  const codexFile = join(codex, 'sessions', 'rollout-c.jsonl');

  await mkdir(join(claude, 'projects', 'p'), { recursive: true });
  await mkdir(join(codex, 'sessions'), { recursive: true });
  await writeFile(claudeFile, '{}');
  await writeFile(codexFile, '{}');

  const database = new DatabaseSync(join(codex, 'state_5.sqlite'));
  database.exec('CREATE TABLE threads (id TEXT PRIMARY KEY, name TEXT, title TEXT, updated_at INTEGER)');

  database
    .prepare('INSERT INTO threads (id, name, title, updated_at) VALUES (?, ?, ?, ?)')
    .run('c', null, 'Old', 0);

  database.close();

  const mutationFixtures: MutationFixtures = {
    roots: {
      ...resolveAgentPaths({
        env: {},
        home: join(claude, '..'),
        platform: 'linux',
      }),
      claude: [claude],
      codex: [codex],
    },
    claudeFile,
    codexFile,
  };
  return mutationFixtures;
};

describe('session rename', () => {
  test('writes native Claude and Codex names', async () => {
    const {
      roots,
      claudeFile,
      codexFile,
    } = await rootsWithFiles();

    await renameSession(roots, {
      agent: 'claude',
      filePath: claudeFile,
      actualSessionId: 's',
    }, ' New name ');

    await renameSession(roots, {
      agent: 'codex',
      filePath: codexFile,
      actualSessionId: 'c',
    }, 'Codex name');

    const file = await readFile(claudeFile, 'utf8');
    expect(file).toContain('"customTitle":"New name"');
    const database = new DatabaseSync(join(roots.codex[0], 'state_5.sqlite'));
    const row = database
      .prepare('SELECT name FROM threads WHERE id = ?')
      .get('c');
    database.close();
    expect(row).toMatchObject({ name: 'Codex name' });
  });

  test('rejects invalid titles and unsafe paths', async () => {
    const { roots, claudeFile } = await rootsWithFiles();
    const outside = await temporaryFolder('outside-');
    const outsideFile = join(outside, 's.jsonl');
    const link = join(roots.claude[0], 'projects', 'p', 'link.jsonl');

    await writeFile(outsideFile, '{}');
    await symlink(claudeFile, link);

    const secondRenameSession = renameSession(
      roots,
      {
        agent: 'claude',
        filePath: claudeFile,
        actualSessionId: 's',
      },
      '',
    );
    await expect(secondRenameSession).rejects.toThrow('between 1 and 200');

    const thirdRenameSession = renameSession(
      roots,
      {
        agent: 'claude',
        filePath: claudeFile,
        actualSessionId: 's',
      },
      'a\nb',
    );
    await expect(thirdRenameSession).rejects.toThrow('between 1 and 200');

    const session = deleteSession(
      roots,
      {
        agent: 'claude',
        filePath: outsideFile,
        actualSessionId: 's',
      },
    );
    await expect(session).rejects.toThrow('outside');

    const secondSession = deleteSession(
      roots,
      {
        agent: 'claude',
        filePath: link,
        actualSessionId: 's',
      },
    );
    await expect(secondSession).rejects.toThrow('outside');

    const picture = claudeFile.replace('.jsonl', '.png');
    await writeFile(picture, '');

    const thirdSession = deleteSession(
      roots,
      {
        agent: 'claude',
        filePath: picture,
        actualSessionId: 's',
      },
    );
    await expect(thirdSession).rejects.toThrow('not a transcript');
  });
});

describe('session deletion by artifact shape', () => {
  test('deletes a Copilot chat but refuses its non-transcript neighbours', async () => {
    const root = await temporaryFolder('mutations-copilot-');
    const chat = join(root, 'chat.jsonl');
    const resource = join(root, 'content.png');

    await writeFile(chat, 'chat');
    await writeFile(resource, 'attachment');

    const roots: AgentRoots = {
      ...resolveAgentPaths({
        env: {},
        home: root,
        platform: 'linux',
      }),
      claude: [root],
      codex: [root],
      copilot: [join(root, 'gone'), root],
    };

    const session = deleteSession(
      roots,
      {
        agent: 'copilot',
        filePath: resource,
        actualSessionId: 'a1b2',
      },
    );
    await expect(session).rejects.toThrow('That file is not a transcript this agent stores.');

    await deleteSession(roots, {
      agent: 'copilot',
      filePath: chat,
      actualSessionId: 'a1b2',
    });

    const secondStat = stat(chat);
    await expect(secondStat).rejects.toThrow();
  });

  test('refuses a transcript name that is really a folder', async () => {
    const { roots, claudeFile } = await rootsWithFiles();
    const folder = claudeFile.replace('s.jsonl', 'folder.jsonl');

    await mkdir(folder, { recursive: true });

    const session = deleteSession(roots, {
      agent: 'claude',
      filePath: folder,
      actualSessionId: 'folder',
    });
    await expect(session).rejects.toThrow('outside');
  });
});

describe('session deletion', () => {
  test('deletes files outright and removes Codex database rows', async () => {
    const {
      roots,
      claudeFile,
      codexFile,
    } = await rootsWithFiles();

    await deleteSession(roots, {
      agent: 'claude',
      filePath: claudeFile,
      actualSessionId: 's',
    });

    await deleteSession(roots, {
      agent: 'codex',
      filePath: codexFile,
      actualSessionId: 'c',
    });

    const file = readFile(claudeFile);
    await expect(file).rejects.toThrow();
    const database = new DatabaseSync(join(roots.codex[0], 'state_5.sqlite'));
    const row = database
      .prepare('SELECT id FROM threads WHERE id = ?')
      .get('c');
    database.close();
    expect(row).toBeUndefined();
  });
});

test('takes the subagents of an oh-my-pi session with it and leaves its neighbours', async () => {
  const home = await temporaryFolder('mutations-ompi-');
  const bucket = join(home, '.omp', 'agent', 'sessions', '-repo');
  const session = join(bucket, 'one.jsonl');
  const neighbour = join(bucket, 'one-more', 'child.jsonl');

  const items = [
    session,
    join(bucket, 'one', 'child.jsonl'),
    neighbour,
  ];

  for (const file of items) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, '{}');
  }

  await deleteSession(resolveAgentPaths({
    env: {},
    home,
    platform: 'linux',
  }), {
    agent: 'ompi',
    filePath: session,
    actualSessionId: 'one',
  });

  const secondStat = stat(session);
  await expect(secondStat).rejects.toThrow();
  const oneStat = stat(join(bucket, 'one'));
  await expect(oneStat).rejects.toThrow();
  const thirdStat = (await stat(neighbour));
  const secondFile = thirdStat.isFile();
  expect(secondFile).toBe(true);
});

test('passes over a chat whose file is already gone and deletes the rest', async () => {
  const { roots, claudeFile } = await rootsWithFiles();
  const folder = dirname(claudeFile);
  const gone = {
    agent: 'claude',
    filePath: join(folder, 'gone.jsonl'),
    actualSessionId: 'gone',
  } as const;
  const left = {
    agent: 'claude',
    filePath: claudeFile,
    actualSessionId: 's',
  } as const;

  await deleteSessions(roots, [gone, left]);

  const file = readFile(claudeFile);
  await expect(file).rejects.toThrow();
});

describe('project deletion', () => {
  test('deletes a dedicated Claude history folder permanently', async () => {
    const { roots, claudeFile } = await rootsWithFiles();

    await deleteProject(roots, {
      agent: 'claude',
      projectId: 'p',
    });

    const file = readFile(claudeFile);
    await expect(file).rejects.toThrow();
  });

  test('rejects unsafe project history folders', async () => {
    const { roots } = await rootsWithFiles();
    const outside = await temporaryFolder('project-outside-');
    const link = join(roots.claude[0], 'projects', 'link');
    const file = join(roots.claude[0], 'projects', 'file');

    await symlink(outside, link);
    await writeFile(file, '{}');

    const project = deleteProject(roots, {
      agent: 'claude',
      projectId: 'link',
    });
    await expect(project).rejects.toThrow('outside');

    const secondProject = deleteProject(roots, {
      agent: 'claude',
      projectId: 'file',
    });
    await expect(secondProject).rejects.toThrow('outside');

    const thirdProject = deleteProject(roots, {
      agent: 'claude',
      projectId: '.',
    });
    await expect(thirdProject).rejects.toThrow('outside');

    const fourthProject = deleteProject(roots, {
      agent: 'claude',
      projectId: `../../${basename(outside)}`,
    });
    await expect(fourthProject).rejects.toThrow('outside');
  });
});

test('refuses to rename for an agent with no title of its own', async () => {
  const { roots, claudeFile } = await rootsWithFiles();

  const secondRenameSession = renameSession(roots, {
    agent: 'pi',
    filePath: claudeFile,
    actualSessionId: 's',
  }, 'New');
  await expect(secondRenameSession).rejects.toThrow('does not support renaming');
});

describe('deleting a session and its prompts', () => {
  test('takes the prompts of the session away with it', async () => {
    const home = await temporaryFolder('delete-prompts-');
    const projectDir = join(home, '.claude', 'projects', 'p');
    const historyPath = join(home, '.claude', 'history.jsonl');
    const filePath = join(projectDir, 'gone.jsonl');

    await mkdir(projectDir, { recursive: true });
    await writeFile(filePath, '{}', 'utf8');

    const path = [
      JSON.stringify({
        display: 'asked here',
        project: '/repo',
        sessionId: 'gone',
        timestamp: 2,
      }),
      JSON.stringify({
        display: 'asked elsewhere',
        project: '/repo',
        sessionId: 'stays',
        timestamp: 1,
      }),
    ].join('\n');
    await writeFile(historyPath, path, 'utf8');

    await deleteSession(
      resolveAgentPaths({
        env: {},
        home,
      }),
      {
        agent: 'claude',
        filePath,
        actualSessionId: 'gone',
      },
      home,
    );

    const left = await readFile(historyPath, 'utf8');

    expect(left).toContain('asked elsewhere');
    expect(left).not.toContain('asked here');
  });
});

describe('folder-backed session deletion', () => {
  const antigravityRoots = async (): Promise<AntigravityFixture> => {
    const home = await temporaryFolder('mutations-antigravity-');
    const brain = join(home, 'brain');
    const conversationDir = join(brain, 'task-1');
    const logs = join(conversationDir, '.system_generated', 'logs');
    const transcript = join(logs, 'transcript_full.jsonl');

    await mkdir(logs, { recursive: true });
    await writeFile(transcript, '{}');

    const antigravityFixture: AntigravityFixture = {
      roots: {
        ...resolveAgentPaths({
          env: {},
          home,
          platform: 'linux',
        }),
        antigravity: [brain],
      },
      conversationDir,
      transcript,
    };
    return antigravityFixture;
  };

  test('takes the whole conversation folder, not just the transcript the reader opened', async () => {
    const {
      roots,
      conversationDir,
      transcript,
    } = await antigravityRoots();

    await deleteSession(roots, {
      agent: 'antigravity',
      filePath: transcript,
      actualSessionId: 'task-1',
    });

    const secondStat = stat(conversationDir);
    await expect(secondStat).rejects.toThrow();
  });

  test('takes a folder the reader opened directly', async () => {
    const { roots, conversationDir } = await antigravityRoots();

    await deleteSession(roots, {
      agent: 'antigravity',
      filePath: conversationDir,
      actualSessionId: 'task-1',
    });

    const secondStat = stat(conversationDir);
    await expect(secondStat).rejects.toThrow();
  });

  test('refuses when no folder above the file carries the session id', async () => {
    const {
      roots,
      conversationDir,
      transcript,
    } = await antigravityRoots();

    const session = deleteSession(roots, {
      agent: 'antigravity',
      filePath: transcript,
      actualSessionId: 'other',
    });
    await expect(session).rejects.toThrow('carries the session id');

    const secondStat = (await stat(conversationDir));
    const directory = secondStat.isDirectory();
    expect(directory).toBe(true);
  });

  test('refuses a session id that names a file rather than a folder', async () => {
    const { roots } = await antigravityRoots();
    const stray = join(roots.antigravity[0] ?? '', 'task-9');

    await writeFile(stray, 'not a folder');

    const session = deleteSession(roots, {
      agent: 'antigravity',
      filePath: stray,
      actualSessionId: 'task-9',
    });
    await expect(session).rejects.toThrow('outside');
  });

  test('refuses a session id that names a folder above the history root', async () => {
    const { roots, conversationDir } = await antigravityRoots();

    const home = dirname(roots.antigravity[0] ?? '');
    const session = deleteSession(roots, {
      agent: 'antigravity',
      filePath: conversationDir,
      actualSessionId: basename(home),
    });

    await expect(session).rejects.toThrow('outside');

    const facts = await stat(conversationDir);
    const kept = facts.isDirectory();

    expect(kept).toBe(true);
  });

  test('refuses a folder outside the agent history root', async () => {
    const { roots } = await antigravityRoots();
    const outside = await temporaryFolder('mutations-antigravity-outside-');
    const conversationDir = join(outside, 'task-2');

    await mkdir(conversationDir, { recursive: true });

    const session = deleteSession(roots, {
      agent: 'antigravity',
      filePath: conversationDir,
      actualSessionId: 'task-2',
    });
    await expect(session).rejects.toThrow('outside');
  });
});

describe('Cursor store session deletion', () => {
  const storeRoots = async (): Promise<StoreFixture> => {
    const home = await temporaryFolder('mutations-cursor-');

    const storeFixture: StoreFixture = {
      databasePath: join(home, 'state.vscdb'),
      roots: {
        ...resolveAgentPaths({
          env: {},
          home,
          platform: 'linux',
        }),
        cursor: [home],
      },
    };
    return storeFixture;
  };

  const rows = (databasePath: string, sql: string): number => {
    const database = new DatabaseSync(databasePath, { readOnly: true });
    const count = Number(database
      .prepare(sql)
      .get()?.n ?? 0);

    database.close();

    return count;
  };

  test('removes a Cursor composer with every bubble filed under it', async () => {
    const { databasePath, roots } = await storeRoots();
    const database = new DatabaseSync(databasePath);

    database.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');

    const items = [
      'composerData:one',
      'bubbleId:one:a',
      'bubbleId:one:b',
      'composerData:two',
      'bubbleId:two:a',
    ];

    for (const key of items) {
      database
        .prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)')
        .run(key, '{}');
    }

    database.close();

    await deleteSession(roots, {
      agent: 'cursor',
      filePath: encodeReference({
        databasePath,
        sessionId: 'one',
      }),
      actualSessionId: 'one',
    }, undefined, noCursor);

    const secondRows = rows(databasePath, "SELECT COUNT(*) AS n FROM cursorDiskKV WHERE key LIKE '%one%'");
    expect(secondRows).toBe(0);
    const thirdRows = rows(databasePath, 'SELECT COUNT(*) AS n FROM cursorDiskKV');
    expect(thirdRows).toBe(2);
  });

  test('refuses a store outside the agent history root', async () => {
    const { roots } = await storeRoots();
    const { databasePath: outside } = await storeRoots();
    const database = new DatabaseSync(outside);

    database.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');

    database
      .prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)')
      .run('composerData:one', '{}');

    database.close();

    const session = deleteSession(roots, {
      agent: 'cursor',
      filePath: encodeReference({
        databasePath: outside,
        sessionId: 'one',
      }),
      actualSessionId: 'one',
    }, undefined, noCursor);
    await expect(session).rejects.toThrow('outside its agent history directory');

    const secondRows = rows(outside, 'SELECT COUNT(*) AS n FROM cursorDiskKV');
    expect(secondRows).toBe(1);
  });

  test('rolls the transaction back when a delete fails halfway', async () => {
    const { databasePath, roots } = await storeRoots();
    const database = new DatabaseSync(databasePath);

    database.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');

    const items = ['composerData:one', 'bubbleId:one:a'];

    for (const key of items) {
      database
        .prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)')
        .run(key, '{}');
    }

    database.exec(`CREATE TRIGGER keep_bubbles BEFORE DELETE ON cursorDiskKV
      WHEN OLD.key LIKE 'bubbleId:%' BEGIN SELECT RAISE(ABORT, 'locked'); END`);

    database.close();

    const session = deleteSession(roots, {
      agent: 'cursor',
      filePath: encodeReference({
        databasePath,
        sessionId: 'one',
      }),
      actualSessionId: 'one',
    }, undefined, noCursor);
    await expect(session).rejects.toThrow('locked');

    const secondRows = rows(databasePath, 'SELECT COUNT(*) AS n FROM cursorDiskKV');
    expect(secondRows).toBe(2);
  });

  const withTranscript = async (home: string, id: string): Promise<string> => {
    const folder = join(home, 'projects', 'app', 'agent-transcripts', id);
    const file = join(folder, `${id}.jsonl`);
    const line = JSON.stringify({
      role: 'user',
      message: {
        content: [{
          type: 'text',
          text: 'Hello',
        }],
      },
    });

    await mkdir(folder, { recursive: true });
    await writeFile(file, line);

    return file;
  };

  const withHeaders = (databasePath: string): void => {
    const database = new DatabaseSync(databasePath);

    database.exec(`
      CREATE TABLE composerHeaders (composerId TEXT PRIMARY KEY);
      INSERT INTO composerHeaders VALUES ('one'), ('two'), ('three');
    `);

    database.close();
  };

  test('clears the database of a chat listed from its transcript, once or twice', async () => {
    const { databasePath, roots } = await storeRoots();
    const filePath = await withTranscript(dirname(databasePath), 'one');
    const target: SessionMutationTarget = {
      agent: 'cursor',
      filePath,
      actualSessionId: 'one',
    };

    withHeaders(databasePath);

    await deleteSession(roots, target, undefined, noCursor);
    await deleteSession(roots, target, undefined, noCursor);

    const left = rows(databasePath, 'SELECT COUNT(*) AS n FROM composerHeaders');
    const file = stat(filePath);
    expect(left).toBe(2);
    await expect(file).rejects.toThrow('ENOENT');
  });

  test('refuses a wrong path while the chat is still there', async () => {
    const { databasePath, roots } = await storeRoots();
    const filePath = await withTranscript(dirname(databasePath), 'one');

    const refused = deleteSession(roots, {
      agent: 'cursor',
      filePath: `${filePath}.gone`,
      actualSessionId: 'one',
    }, undefined, noCursor);
    await expect(refused).rejects.toThrow('ENOENT');
  });

  test('deletes a Cursor project in one go and checks for Cursor once', async () => {
    const { databasePath, roots } = await storeRoots();
    const listProcesses = vi.fn(noCursor);

    await withTranscript(dirname(databasePath), 'one');
    await withTranscript(dirname(databasePath), 'two');
    withHeaders(databasePath);

    await deleteProject(roots, {
      agent: 'cursor',
      projectId: 'app',
    }, listProcesses);

    const left = rows(databasePath, 'SELECT COUNT(*) AS n FROM composerHeaders');
    expect(left).toBe(1);
    expect(listProcesses).toHaveBeenCalledTimes(1);
  });
});

describe('project deletion beyond a history folder', () => {
  test('takes every session filed under the project with it', async () => {
    const home = await temporaryFolder('mutations-pi-');
    const root = join(home, '.pi', 'agent', 'sessions');
    const files = [
      join(root, 'one', 'a.jsonl'),
      join(root, 'one', 'b.jsonl'),
      join(root, 'two', 'c.jsonl'),
    ];

    for (const file of files) {
      await mkdir(dirname(file), { recursive: true });

      await writeFile(file, JSON.stringify({
        type: 'message',
        timestamp: '2026-01-01T00:00:00Z',
        message: {
          role: 'user',
          content: 'Hi',
        },
      }));
    }

    await deleteProject(resolveAgentPaths({
      env: {},
      home,
      platform: 'linux',
    }), {
      agent: 'pi',
      projectId: 'one',
    });

    const secondStat = stat(files[0] ?? '');
    await expect(secondStat).rejects.toThrow();
    const thirdStat = stat(files[1] ?? '');
    await expect(thirdStat).rejects.toThrow();
    const fourthStat = (await stat(files[2] ?? ''));
    const secondFile = fourthStat.isFile();
    expect(secondFile).toBe(true);
  });

  test('deletes a CodeBuddy history folder the way it deletes Claude Code', async () => {
    const home = await temporaryFolder('mutations-codebuddy-');
    const projectDir = join(home, '.codebuddy', 'projects', 'p');

    await mkdir(projectDir, { recursive: true });
    await writeFile(join(projectDir, 's.jsonl'), '{}');

    await deleteProject(
      resolveAgentPaths({
        env: {},
        home,
        platform: 'linux',
      }),
      {
        agent: 'codebuddy',
        projectId: 'p',
      },
    );

    const secondStat = stat(projectDir);
    await expect(secondStat).rejects.toThrow();
  });

  test('refuses an agent with no history directory on this machine', async () => {
    const { roots } = await rootsWithFiles();

    const project = deleteProject({
      ...roots,
      codebuddy: [],
    }, {
      agent: 'codebuddy',
      projectId: 'p',
    });
    await expect(project).rejects.toThrow('no history directory');
  });
});

test('deletes a Codex chat from the profile that owns it and no other', async () => {
  const first = await rootsWithFiles();
  const second = await rootsWithFiles();
  const roots: AgentRoots = {
    ...first.roots,
    codex: [first.roots.codex[0], second.roots.codex[0]],
  };

  await deleteSession(roots, {
    agent: 'codex',
    filePath: second.codexFile,
    actualSessionId: 'c',
  });

  const counts = roots.codex
    .map((root) => {
      const path = join(root, 'state_5.sqlite');
      const database = new DatabaseSync(path);
      const row = database
        .prepare('SELECT count(*) AS total FROM threads')
        .get();

      database.close();

      return row?.total;
    });

  expect(counts).toEqual([1, 0]);
});

const codexProject = async () => {
  const fixtures = await rootsWithFiles();
  const [root] = fixtures.roots.codex;

  const fileOf = async (id: string, extra: JsonObject = {}): Promise<string> => {
    const file = join(root, 'sessions', `rollout-2026-01-02T03-04-05-${id}.jsonl`);
    const header = {
      type: 'session_meta',
      timestamp: '2026-01-01T00:00:00Z',
      payload: {
        id,
        cwd: '/work/app',
        ...extra,
      },
    };
    const message = {
      type: 'response_item',
      timestamp: '2026-01-01T00:00:00Z',
      payload: {
        type: 'message',
        role: 'user',
        content: [{
          type: 'input_text',
          text: 'Hi',
        }],
      },
    };
    await writeFile(file, `${JSON.stringify(header)}\n${JSON.stringify(message)}\n`);

    return file;
  };

  const project = {
    roots: fixtures.roots,
    fileOf,
  };
  return project;
};

test('deletes a Codex project whose chats build on each other in one go', async () => {
  const { roots, fileOf } = await codexProject();
  const parent = await fileOf('parent');
  const fork = await fileOf('fork', { history_base: { thread_id: 'parent' } });

  await deleteProject(roots, {
    agent: 'codex',
    projectId: '/work/app',
  });

  const parentStat = stat(parent);
  await expect(parentStat).rejects.toThrow('ENOENT');
  const forkStat = stat(fork);
  await expect(forkStat).rejects.toThrow('ENOENT');
});

const codexChain = async () => {
  const { roots, fileOf } = await codexProject();
  const parent = await fileOf('parent');
  const fork = await fileOf('fork', { history_base: { thread_id: 'parent' } });
  const forkOfFork = await fileOf('fork-of-fork', { history_base: { thread_id: 'fork' } });
  const child = await fileOf('child');
  const childFork = await fileOf('child-fork', { history_base: { thread_id: 'child' } });
  const files = {
    parent,
    fork,
    forkOfFork,
    child,
    childFork,
  };
  const statePath = join(roots.codex[0], 'state_5.sqlite');
  const database = new DatabaseSync(statePath);
  database.exec('CREATE TABLE thread_spawn_edges (parent_thread_id TEXT, child_thread_id TEXT)');
  database.exec("INSERT INTO thread_spawn_edges VALUES ('parent', 'child')");
  database.close();

  const targetOf = (filePath: string): SessionMutationTarget => {
    const target: SessionMutationTarget = {
      agent: 'codex',
      filePath,
      actualSessionId: basename(filePath, '.jsonl').slice('rollout-2026-01-02T03-04-05-'.length),
    };
    return target;
  };

  const chain = {
    roots,
    files,
    targetOf,
  };
  return chain;
};

const PARENT_FIRST: readonly ChainFile[] = [
  'parent',
  'child',
  'fork',
  'childFork',
  'forkOfFork',
];

test.each([
  ['the parent first', PARENT_FIRST],
  ['the parent last', PARENT_FIRST.toReversed()],
  ['the forks around their parent', [
    'forkOfFork',
    'parent',
    'childFork',
    'fork',
  ]],
] satisfies readonly (readonly [string, readonly ChainFile[]])[])(
  'deletes a selected Codex chat with its forks and sub-chats, %s',
  async (_, order) => {
    const {
      roots,
      files,
      targetOf,
    } = await codexChain();
    const targets = order
      .map((name) => {
        return targetOf(files[name]);
      });

    await deleteSessions(roots, targets);

    const left = Object.values(files).filter(existsSync);
    expect(left).toEqual([]);
  },
);

test.each([
  [
    'a fork of a fork',
    [
      'parent',
      'fork',
      'childFork',
    ],
    'fork-of-fork',
  ],
  [
    'a fork of a sub-chat',
    [
      'forkOfFork',
      'fork',
      'parent',
    ],
    'child-fork',
  ],
] satisfies readonly (readonly [string, readonly ChainFile[], string])[])(
  'deletes nothing in a Codex selection that leaves out %s, in either order',
  async (_, names, needed) => {
    const {
      roots,
      files,
      targetOf,
    } = await codexChain();
    const selected = names
      .map((name) => {
        return targetOf(files[name]);
      });
    const orders = [selected, selected.toReversed()];

    for (const targets of orders) {
      const deletion = deleteSessions(roots, targets);
      await expect(deletion).rejects.toThrow(`the forked chat ${needed} still needs`);
    }

    const all = Object.values(files);
    const left = all.filter(existsSync);
    expect(left).toEqual(all);
  },
);

test('deletes a Codex selection whose sub-chat already went', async () => {
  const {
    roots,
    files,
    targetOf,
  } = await codexChain();
  await rm(files.childFork);
  await rm(files.child);

  await deleteSessions(roots, [targetOf(files.child), targetOf(files.forkOfFork)]);

  const left = Object.values(files).filter(existsSync);
  expect(left).toEqual([files.parent, files.fork]);
});

test('accepts a Codex sub-chat that already went with its parent, and nothing else missing', async () => {
  const { roots, fileOf } = await codexProject();
  const other = await fileOf('other');

  const folder = dirname(other);
  const gone = deleteSession(roots, {
    agent: 'codex',
    filePath: join(folder, 'rollout-2026-01-02T03-04-05-child.jsonl'),
    actualSessionId: 'child',
  });
  await expect(gone).resolves.toBeUndefined();

  const moved = deleteSession(roots, {
    agent: 'codex',
    filePath: join(folder, 'elsewhere.jsonl'),
    actualSessionId: 'other',
  });
  await expect(moved).rejects.toThrow('ENOENT');
});
