import {
  mkdir,
  mkdtemp,
  readFile,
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
  test,
  vi,
} from 'vitest';

import { resolveAgentPaths } from '@services/agents/agentsService';

import { encodeReference } from '../../history/utils/cursorStoreUtils';

import {
  deleteProject,
  deleteSession,
  renameSession,
} from './mutationUtils';

import type { AgentRoots } from '@services/agents/agentsService';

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

/*
 * Every case builds a real temp tree and a real SQLite file, so on a busy machine
 * one can pass the 5s default on IO alone. Raised for this file only.
 */
vi.setConfig({ testTimeout: 30_000 });

const rootsWithFiles = async (): Promise<MutationFixtures> => {
  const claude = await mkdtemp(join(tmpdir(), 'mutations-claude-'));
  const codex = await mkdtemp(join(tmpdir(), 'mutations-codex-'));
  const claudeFile = join(claude, 'projects', 'p', 's.jsonl');
  const codexFile = join(codex, 'sessions', 'rollout-c.jsonl');

  await mkdir(join(claude, 'projects', 'p'), { recursive: true });
  await mkdir(join(codex, 'sessions'), { recursive: true });
  await writeFile(claudeFile, '{}');
  await writeFile(codexFile, '{}');

  const database = new DatabaseSync(join(codex, 'state_5.sqlite'));
  database.exec('CREATE TABLE threads (id TEXT PRIMARY KEY, name TEXT, title TEXT, updated_at INTEGER)');
  database.prepare('INSERT INTO threads (id, name, title, updated_at) VALUES (?, ?, ?, ?)')
    .run('c', null, 'Old', 0);
  database.close();

  return {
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

    expect(await readFile(claudeFile, 'utf8')).toContain('"customTitle":"New name"');
    const database = new DatabaseSync(join(roots.codex[0], 'state_5.sqlite'));
    const row = database.prepare('SELECT name FROM threads WHERE id = ?').get('c');
    database.close();
    expect(row).toMatchObject({ name: 'Codex name' });
  });

  test('rejects invalid titles and unsafe paths', async () => {
    const { roots, claudeFile } = await rootsWithFiles();
    const outside = await mkdtemp(join(tmpdir(), 'outside-'));
    const outsideFile = join(outside, 's.jsonl');
    const link = join(roots.claude[0], 'projects', 'p', 'link.jsonl');

    await writeFile(outsideFile, '{}');
    await symlink(claudeFile, link);

    await expect(renameSession(
      roots,
      {
        agent: 'claude',
        filePath: claudeFile,
        actualSessionId: 's',
      },
      '',
    )).rejects.toThrow('between 1 and 200');
    await expect(renameSession(
      roots,
      {
        agent: 'claude',
        filePath: claudeFile,
        actualSessionId: 's',
      },
      'a\nb',
    )).rejects.toThrow('between 1 and 200');
    await expect(deleteSession(
      roots,
      {
        agent: 'claude',
        filePath: outsideFile,
        actualSessionId: 's',
      },
    )).rejects.toThrow('outside');
    await expect(deleteSession(
      roots,
      {
        agent: 'claude',
        filePath: link,
        actualSessionId: 's',
      },
    )).rejects.toThrow('outside');
    await expect(deleteSession(
      roots,
      {
        agent: 'claude',
        filePath: claudeFile.replace('.jsonl', '.png'),
        actualSessionId: 's',
      },
    )).rejects.toThrow('not a transcript');
  });
});

describe('session deletion by artifact shape', () => {
  test('deletes a Copilot chat but refuses its non-transcript neighbours', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mutations-copilot-'));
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

    await expect(deleteSession(
      roots,
      {
        agent: 'copilot',
        filePath: resource,
        actualSessionId: 'a1b2',
      },
    )).rejects.toThrow('That file is not a transcript this agent stores.');

    await deleteSession(roots, {
      agent: 'copilot',
      filePath: chat,
      actualSessionId: 'a1b2',
    });

    await expect(stat(chat)).rejects.toThrow();
  });

  test('refuses a transcript name that is really a folder', async () => {
    const { roots, claudeFile } = await rootsWithFiles();
    const folder = claudeFile.replace('s.jsonl', 'folder.jsonl');

    await mkdir(folder, { recursive: true });

    await expect(deleteSession(roots, {
      agent: 'claude',
      filePath: folder,
      actualSessionId: 'folder',
    })).rejects.toThrow('outside');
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

    await expect(readFile(claudeFile)).rejects.toThrow();
    const database = new DatabaseSync(join(roots.codex[0], 'state_5.sqlite'));
    const row = database.prepare('SELECT id FROM threads WHERE id = ?').get('c');
    database.close();
    expect(row).toBeUndefined();
  });
});

test('takes the subagents of an oh-my-pi session with it and leaves its neighbours', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mutations-ompi-'));
  const bucket = join(home, '.omp', 'agent', 'sessions', '-repo');
  const session = join(bucket, 'one.jsonl');
  const neighbour = join(bucket, 'one-more', 'child.jsonl');

  for (const file of [session, join(bucket, 'one', 'child.jsonl'), neighbour]) {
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

  await expect(stat(session)).rejects.toThrow();
  await expect(stat(join(bucket, 'one'))).rejects.toThrow();
  expect((await stat(neighbour)).isFile()).toBe(true);
});

describe('project deletion', () => {
  test('deletes a dedicated Claude history folder permanently', async () => {
    const { roots, claudeFile } = await rootsWithFiles();

    await deleteProject(roots, {
      agent: 'claude',
      projectId: 'p',
    });

    await expect(readFile(claudeFile)).rejects.toThrow();
  });

  test('rejects unsafe project history folders', async () => {
    const { roots } = await rootsWithFiles();
    const outside = await mkdtemp(join(tmpdir(), 'project-outside-'));
    const link = join(roots.claude[0], 'projects', 'link');
    const file = join(roots.claude[0], 'projects', 'file');

    await symlink(outside, link);
    await writeFile(file, '{}');

    await expect(deleteProject(roots, {
      agent: 'claude',
      projectId: 'link',
    })).rejects.toThrow('outside');
    await expect(deleteProject(roots, {
      agent: 'claude',
      projectId: 'file',
    })).rejects.toThrow('outside');
    await expect(deleteProject(roots, {
      agent: 'claude',
      projectId: '.',
    })).rejects.toThrow('outside');
    await expect(deleteProject(roots, {
      agent: 'claude',
      projectId: `../../${basename(outside)}`,
    })).rejects.toThrow('outside');
  });
});

test('refuses to rename for an agent with no title of its own', async () => {
  const { roots, claudeFile } = await rootsWithFiles();

  await expect(renameSession(roots, {
    agent: 'pi',
    filePath: claudeFile,
    actualSessionId: 's',
  }, 'New')).rejects.toThrow('does not support renaming');
});

describe('deleting a session and its prompts', () => {
  test('takes the prompts of the session away with it', async () => {
    const home = await mkdtemp(join(tmpdir(), 'delete-prompts-'));
    const projectDir = join(home, '.claude', 'projects', 'p');
    const historyPath = join(home, '.claude', 'history.jsonl');
    const filePath = join(projectDir, 'gone.jsonl');

    await mkdir(projectDir, { recursive: true });
    await writeFile(filePath, '{}', 'utf8');
    await writeFile(historyPath, [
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
    ].join('\n'), 'utf8');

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
    const home = await mkdtemp(join(tmpdir(), 'mutations-antigravity-'));
    const brain = join(home, 'brain');
    const conversationDir = join(brain, 'task-1');
    const logs = join(conversationDir, '.system_generated', 'logs');
    const transcript = join(logs, 'transcript_full.jsonl');

    await mkdir(logs, { recursive: true });
    await writeFile(transcript, '{}');

    return {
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

    await expect(stat(conversationDir)).rejects.toThrow();
  });

  test('takes a folder the reader opened directly', async () => {
    const { roots, conversationDir } = await antigravityRoots();

    await deleteSession(roots, {
      agent: 'antigravity',
      filePath: conversationDir,
      actualSessionId: 'task-1',
    });

    await expect(stat(conversationDir)).rejects.toThrow();
  });

  test('refuses when no folder above the file carries the session id', async () => {
    const {
      roots,
      conversationDir,
      transcript,
    } = await antigravityRoots();

    await expect(deleteSession(roots, {
      agent: 'antigravity',
      filePath: transcript,
      actualSessionId: 'other',
    })).rejects.toThrow('carries the session id');

    expect((await stat(conversationDir)).isDirectory()).toBe(true);
  });

  test('refuses a session id that names a file rather than a folder', async () => {
    const { roots } = await antigravityRoots();
    const stray = join(roots.antigravity[0] ?? '', 'task-9');

    await writeFile(stray, 'not a folder');

    await expect(deleteSession(roots, {
      agent: 'antigravity',
      filePath: stray,
      actualSessionId: 'task-9',
    })).rejects.toThrow('outside');
  });

  test('refuses a folder outside the agent history root', async () => {
    const { roots } = await antigravityRoots();
    const outside = await mkdtemp(join(tmpdir(), 'mutations-antigravity-outside-'));
    const conversationDir = join(outside, 'task-2');

    await mkdir(conversationDir, { recursive: true });

    await expect(deleteSession(roots, {
      agent: 'antigravity',
      filePath: conversationDir,
      actualSessionId: 'task-2',
    })).rejects.toThrow('outside');
  });
});

describe('Cursor store session deletion', () => {
  const storeRoots = async (): Promise<StoreFixture> => {
    const home = await mkdtemp(join(tmpdir(), 'mutations-cursor-'));

    return {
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
  };

  const rows = (databasePath: string, sql: string): number => {
    const database = new DatabaseSync(databasePath, { readOnly: true });
    const count = Number(database.prepare(sql).get()?.n ?? 0);

    database.close();

    return count;
  };

  test('removes a Cursor composer with every bubble filed under it', async () => {
    const { databasePath, roots } = await storeRoots();
    const database = new DatabaseSync(databasePath);

    database.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');

    for (const key of [
      'composerData:one',
      'bubbleId:one:a',
      'bubbleId:one:b',
      'composerData:two',
      'bubbleId:two:a',
    ]) {
      database.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)').run(key, '{}');
    }

    database.close();

    await deleteSession(roots, {
      agent: 'cursor',
      filePath: encodeReference({
        databasePath,
        sessionId: 'one',
      }),
      actualSessionId: 'one',
    });

    expect(rows(databasePath, "SELECT COUNT(*) AS n FROM cursorDiskKV WHERE key LIKE '%one%'")).toBe(0);
    expect(rows(databasePath, 'SELECT COUNT(*) AS n FROM cursorDiskKV')).toBe(2);
  });

  test('refuses a store outside the agent history root', async () => {
    const { roots } = await storeRoots();
    const { databasePath: outside } = await storeRoots();
    const database = new DatabaseSync(outside);

    database.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');
    database.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)').run('composerData:one', '{}');
    database.close();

    await expect(deleteSession(roots, {
      agent: 'cursor',
      filePath: encodeReference({
        databasePath: outside,
        sessionId: 'one',
      }),
      actualSessionId: 'one',
    })).rejects.toThrow('outside its agent history directory');

    expect(rows(outside, 'SELECT COUNT(*) AS n FROM cursorDiskKV')).toBe(1);
  });

  test('rolls the transaction back when a delete fails halfway', async () => {
    const { databasePath, roots } = await storeRoots();
    const database = new DatabaseSync(databasePath);

    database.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value TEXT)');

    for (const key of ['composerData:one', 'bubbleId:one:a']) {
      database.prepare('INSERT INTO cursorDiskKV (key, value) VALUES (?, ?)').run(key, '{}');
    }

    database.exec(`CREATE TRIGGER keep_bubbles BEFORE DELETE ON cursorDiskKV
      WHEN OLD.key LIKE 'bubbleId:%' BEGIN SELECT RAISE(ABORT, 'locked'); END`);
    database.close();

    await expect(deleteSession(roots, {
      agent: 'cursor',
      filePath: encodeReference({
        databasePath,
        sessionId: 'one',
      }),
      actualSessionId: 'one',
    })).rejects.toThrow('locked');

    expect(rows(databasePath, 'SELECT COUNT(*) AS n FROM cursorDiskKV')).toBe(2);
  });
});

describe('project deletion beyond a history folder', () => {
  test('takes every session filed under the project with it', async () => {
    const home = await mkdtemp(join(tmpdir(), 'mutations-pi-'));
    const root = join(home, '.pi', 'agent', 'sessions');
    const files = [join(root, 'one', 'a.jsonl'), join(root, 'one', 'b.jsonl'), join(root, 'two', 'c.jsonl')];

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

    await expect(stat(files[0] ?? '')).rejects.toThrow();
    await expect(stat(files[1] ?? '')).rejects.toThrow();
    expect((await stat(files[2] ?? '')).isFile()).toBe(true);
  });

  test('deletes a CodeBuddy history folder the way it deletes Claude Code', async () => {
    const home = await mkdtemp(join(tmpdir(), 'mutations-codebuddy-'));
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

    await expect(stat(projectDir)).rejects.toThrow();
  });

  test('refuses an agent with no history directory on this machine', async () => {
    const { roots } = await rootsWithFiles();

    await expect(deleteProject({
      ...roots,
      codebuddy: [],
    }, {
      agent: 'codebuddy',
      projectId: 'p',
    })).rejects.toThrow('no history directory');
  });
});
