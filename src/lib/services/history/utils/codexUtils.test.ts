import {
  mkdir,
  mkdtemp,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  listCodexProjects,
  listCodexSessions,
  parseCodexHistory,
} from './codexUtils';

import type {
  HistoryEntry,
  PatchHunk,
  ToolCall,
  ToolOutcome,
} from '../types';

interface OutputPart {
  readonly type: string;
  readonly text: string;
}

const line = (type: string, payload: object, timestamp = '2026-01-01T00:00:00.000Z'): string => {
  return JSON.stringify({
    type,
    timestamp,
    payload,
  });
};

const history = (id: string, cwd: string): string => {
  const text: string = [
    line('session_meta', {
      id,
      cwd,
    }),
    line('turn_context', {
      model: 'gpt-5',
      cwd,
    }),
    line('response_item', {
      type: 'message',
      role: 'user',
      content: [{
        type: 'input_text',
        text: 'Build it',
      }],
    }),
    line('response_item', {
      type: 'message',
      role: 'assistant',
      content: [{
        type: 'output_text',
        text: 'Done',
      }],
    }),
  ].join('\n');
  return text;
};

describe('parseCodexHistory', () => {
  const EXPECTED_AT = {
    kind: 'assistant',
    usage: {
      inputTokens: 10,
      outputTokens: 3,
      cacheCreationTokens: 2,
      cacheReadTokens: 4,
    },
  };

  test('maps messages, tools, outcomes, compaction, and metadata', () => {
    const content = [
      '',
      '{bad',
      line('session_meta', {
        id: 'thread-1',
        cwd: '/repo',
      }, 'bad-date'),
      line('session_meta', {
        id: 'ignored',
        cwd: '/ignored',
      }),
      line('turn_context', {
        model: 'gpt-5',
        cwd: '/fallback',
      }),
      line('turn_context', {}),
      line('compacted', {}),
      line('response_item', {
        type: 'message',
        role: 'user',
        content: [{ text: 'First question' }, { type: 'image' }],
      }),
      line('response_item', {
        type: 'message',
        role: 'assistant',
        content: [{ text: 'Answer' }],
      }),
      line('response_item', {
        type: 'message',
        role: 'assistant',
        content: [],
      }),
      line('response_item', {
        type: 'message',
        role: 'other',
        content: [],
      }),
      line('response_item', {
        type: 'function_call',
        call_id: 'c1',
        name: 'exec_command',
        arguments: '{"cmd":"pnpm test"}',
      }),
      line('response_item', {
        type: 'function_call',
        id: 'c2',
        name: 'read_file',
        arguments: '{bad',
      }),
      line('response_item', {
        type: 'function_call',
        arguments: '{"command":"pwd"}',
      }),
      line('response_item', { type: 'function_call' }),
      line('response_item', {
        type: 'function_call_output',
        call_id: 'c1',
        output: '{"output":"ok"}',
      }),
      line('response_item', {
        type: 'function_call_output',
        call_id: 'c2',
        output: 'raw',
      }),
      line('response_item', { type: 'function_call_output' }),
      line('response_item', {
        type: 'custom_tool_call',
        id: 'custom-1',
        call_id: 'c3',
        name: 'exec',
        input: 'const r = await tools.exec_command({"cmd":"pnpm check && echo \\"done\\"","workdir":"/repo"});',
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        id: 'custom-output-1',
        call_id: 'c3',
        output: [
          {
            type: 'input_text',
            text: 'Script completed\nWall time 0.1 seconds\nOutput:\n',
          },
          {
            type: 'input_text',
            text: 'all green',
          },
        ],
      }),
      line('response_item', {
        type: 'reasoning',
        id: 'reasoning-1',
        summary: [{
          type: 'summary_text',
          text: 'Checking the gate',
        }],
      }),
      line('response_item', { type: 'unsupported' }),
      line('event_msg', {
        type: 'token_count',
        info: {
          last_token_usage: {
            input_tokens: 10,
            cached_input_tokens: 4,
            cache_write_input_tokens: 2,
            output_tokens: 3,
          },
        },
      }),
    ].join('\n');
    const parsed = parseCodexHistory(content);

    expect(parsed).toMatchObject({
      actualSessionId: 'thread-1',
      cwd: '/repo',
      title: 'First question',
    });

    expect(parsed.entries).toHaveLength(14);
    const json = JSON.stringify(parsed.entries);
    expect(json).toContain('pnpm test');
    const secondJson = JSON.stringify(parsed.entries);
    expect(secondJson).toContain('pnpm check');
    const thirdJson = JSON.stringify(parsed.entries);
    expect(thirdJson).toContain('all green');
    const fourthJson = JSON.stringify(parsed.entries);
    expect(fourthJson).not.toContain('Wall time');
    const fifthJson = JSON.stringify(parsed.entries);
    expect(fifthJson).toContain('Checking the gate');
    const sixthJson = JSON.stringify(parsed.entries);
    expect(sixthJson).toContain('Conversation compacted');
    const seventhJson = JSON.stringify(parsed.entries);
    expect(seventhJson).toContain('raw');
    const item = parsed.entries.at(-1);
    expect(item).toMatchObject(EXPECTED_AT);
  });

  test('uses fallbacks for incomplete history', () => {
    const path = [
      line('turn_context', { cwd: '/fallback' }),
      line('event_msg', {
        type: 'token_count',
        info: { last_token_usage: {} },
      }),
      line('event_msg', { type: 'token_count' }),
      line('response_item', {
        type: 'reasoning',
        summary: [{ type: 'summary_text' }],
      }),
      line('response_item', { type: 'reasoning' }),
      line('response_item', {
        type: 'custom_tool_call_output',
        output: [{ type: 'input_text' }],
      }),
      line('response_item', {
        type: 'message',
        role: 'user',
        content: [],
      }, ''),
    ].join('\n');
    const parsed = parseCodexHistory(path);

    expect(parsed).toMatchObject({
      cwd: '/fallback',
      firstTimestampMs: Date.parse('2026-01-01T00:00:00.000Z'),
      lastTimestampMs: Date.parse('2026-01-01T00:00:00.000Z'),
    });

    expect(parseCodexHistory('{}').cwd).toBe('unknown');
    expect(parseCodexHistory('42').cwd).toBe('unknown');
    expect(parseCodexHistory('null').cwd).toBe('unknown');

    const secondPath = [
      line('session_meta', {}),
      line('response_item', {
        type: 'message',
        role: 'user',
      }),
    ].join('\n');
    expect(parseCodexHistory(secondPath).cwd).toBe('unknown');
  });

  test('titles a session from the first typed turn, not the injected preamble', () => {
    const preamble = '<environment_context><cwd>/repo</cwd></environment_context>';
    const path = [
      line('session_meta', {
        id: 'a',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'message',
        role: 'user',
        content: [{ text: preamble }],
      }),
      line('response_item', {
        type: 'message',
        role: 'user',
        content: [{ text: 'Fix the parser\n<recommended_plugins>catalog</recommended_plugins>' }],
      }),
    ].join('\n');
    const parsed = parseCodexHistory(path);

    expect(parsed.title).toBe('Fix the parser');

    expect(parsed.entries[0]).toMatchObject({
      kind: 'user',
      meta: true,
    });

    expect(parsed.entries[1]).toMatchObject({
      kind: 'user',
      meta: false,
      text: 'Fix the parser',
      injectedText: '<recommended_plugins>catalog</recommended_plugins>',
    });
  });

  test('titles a session with the file name behind a file URL first message', () => {
    const path = [
      line('session_meta', {
        id: 'a',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'message',
        role: 'user',
        content: [{ text: 'file:///Users/dev/DNCR_Screen.png' }],
      }),
    ].join('\n');
    const parsed = parseCodexHistory(path);

    expect(parsed.title).toBe('DNCR_Screen.png');
  });
});

describe('Codex history discovery', () => {
  test('discovers active and archived rollouts grouped by cwd', async () => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'codex-history-'));
    const active = join(root, 'sessions', '2026', '01');
    const archived = join(root, 'archived_sessions');

    await mkdir(active, { recursive: true });
    await mkdir(archived, { recursive: true });
    await writeFile(join(active, 'rollout-a.jsonl'), history('a', '/repo/alpha'));
    await writeFile(join(active, 'rollout-a2.jsonl'), history('a2', '/repo/alpha'));
    await writeFile(join(archived, 'rollout-b.jsonl'), history('b', '/repo/beta'));

    const path = [
      line('session_meta', { id: 'unknown' }),
      line('response_item', {
        type: 'message',
        role: 'user',
        content: [{ text: 'Mystery' }],
      }),
    ].join('\n');
    await writeFile(join(archived, 'rollout-unknown.jsonl'), path);

    await writeFile(join(active, 'ignore.txt'), 'nope');
    await writeFile(join(active, 'rollout-empty.jsonl'), '{}');
    await symlink(join(active, 'rollout-a.jsonl'), join(active, 'rollout-link.jsonl'));

    const projects = await listCodexProjects(root);
    const sessions = await listCodexSessions(root, '/repo/alpha');

    const mapped = projects
      .map((project) => {
        return project.name;
      });
    expect(mapped).toEqual(expect.arrayContaining(['alpha', 'beta']));

    expect(sessions).toHaveLength(2);

    expect(sessions).toContainEqual(expect.objectContaining({
      agent: 'codex',
      actualSessionId: 'a',
      title: 'Build it',
    }));

    const codexSessions = await listCodexSessions(root, '/missing');
    expect(codexSessions).toEqual([]);

    expect(projects).toContainEqual(expect.objectContaining({
      name: 'Unknown project',
      actualPath: undefined,
    }));
  });

  test('skips a rollout it cannot read', async () => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'codex-locked-'));
    const active = join(root, 'sessions');

    await mkdir(active);
    await writeFile(join(active, 'rollout-locked.jsonl'), history('a', '/repo/alpha'), { mode: 0o000 });

    const projects = await listCodexProjects(root);
    expect(projects).toEqual([]);
  });

  test('handles absent history folders', async () => {
    const tempDir = tmpdir();
    const root = await mkdtemp(join(tempDir, 'codex-empty-'));

    const codexProjects = await listCodexProjects(root);
    expect(codexProjects).toEqual([]);
  });
});

describe('codex events that carry a whole call', () => {
  test('reads an mcp call and its result from the one event that reports them', () => {
    const path = [
      line('session_meta', {
        id: 's1',
        cwd: '/repo',
      }),
      line('event_msg', {
        type: 'mcp_tool_call_end',
        call_id: 'mcp-1',
        invocation: {
          server: 'node_repl',
          tool: 'js',
          arguments: { command: 'ls' },
        },
        result: {
          Ok: {
            content: [{
              type: 'text',
              text: 'ran it',
            }],
          },
        },
      }),
    ].join('\n');
    const session = parseCodexHistory(path);

    const call = session.entries
      .find((entry) => {
        return entry.kind === 'assistant';
      });

    if (call?.kind !== 'assistant' || call.blocks[0]?.blockType !== 'tool-use') {
      throw new Error('expected an mcp tool call');
    }

    expect(call.blocks[0].call.serverName).toBe('node_repl');
    expect(call.blocks[0].call.name).toBe('js');

    const outcome = session.entries
      .find((entry) => {
        return entry.kind === 'user' && entry.outcomes.length > 0;
      });

    if (outcome?.kind !== 'user') {
      throw new Error('expected an mcp outcome');
    }

    expect(outcome.outcomes[0]).toMatchObject({
      toolUseId: 'mcp-1',
      status: 'ok',
      text: 'ran it',
    });
  });

  test('reports an mcp call that failed', () => {
    const path = [
      line('session_meta', {
        id: 's2',
        cwd: '/repo',
      }),
      line('event_msg', {
        type: 'mcp_tool_call_end',
        call_id: 'mcp-2',
        invocation: {
          tool: 'js',
        },
        result: { Err: 'server unreachable' },
      }),
    ].join('\n');
    const session = parseCodexHistory(path);
    const outcome = session.entries
      .find((entry) => {
        return entry.kind === 'user' && entry.outcomes.length > 0;
      });

    if (outcome?.kind !== 'user') {
      throw new Error('expected an mcp outcome');
    }

    expect(outcome.outcomes[0]).toMatchObject({
      status: 'error',
      text: 'server unreachable',
    });
  });

  test('falls back when the event names neither the tool nor the call, and returns nothing', () => {
    const path = [
      line('session_meta', {
        id: 's5',
        cwd: '/repo',
      }),
      line('event_msg', {
        type: 'mcp_tool_call_end',
        invocation: { server: 'node_repl' },
        result: { Ok: { content: [{ type: 'image' }] } },
      }),
    ].join('\n');
    const session = parseCodexHistory(path);
    const call = session.entries
      .find((entry) => {
        return entry.kind === 'assistant';
      });
    const outcome = session.entries
      .find((entry) => {
        return entry.kind === 'user' && entry.outcomes.length > 0;
      });

    if (call?.kind !== 'assistant' || call.blocks[0]?.blockType !== 'tool-use' || outcome?.kind !== 'user') {
      throw new Error('expected an mcp call and its outcome');
    }

    expect(call.blocks[0].call.name).toBe('tool');
    expect(call.blocks[0].call.id).toBe(outcome.outcomes[0]?.toolUseId);
    expect(outcome.outcomes[0]?.text).toBeUndefined();
  });

  test('ignores an mcp event with no invocation to describe', () => {
    const path = [
      line('session_meta', {
        id: 's3',
        cwd: '/repo',
      }),
      line('event_msg', { type: 'mcp_tool_call_end' }),
    ].join('\n');
    const session = parseCodexHistory(path);

    expect(session.entries).toEqual([]);
  });

  test('marks a compaction that arrives as a response item', () => {
    const path = [
      line('session_meta', {
        id: 's4',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'compaction',
        id: 'cmp_1',
        encrypted_content: 'opaque',
      }),
    ].join('\n');
    const session = parseCodexHistory(path);

    expect(session.entries).toEqual([{
      kind: 'summary',
      text: 'Conversation compacted',
    }]);
  });
});

describe('codex branches', () => {
  test('keeps the branch the session was started on', () => {
    const path = [
      line('session_meta', {
        id: 'thread-9',
        cwd: '/repo',
        git: { branch: 'feat/login' },
      }),
    ].join('\n');
    const parsed = parseCodexHistory(path);

    expect(parsed.gitBranch).toBe('feat/login');
  });

  test('reports no branch when the work was not in a repository', () => {
    const path = [
      line('session_meta', {
        id: 'thread-9',
        cwd: '/repo',
        git: { branch: '' },
      }),
    ].join('\n');
    const outside = parseCodexHistory(path);
    const secondPath = [
      line('session_meta', {
        id: 'thread-9',
        cwd: '/repo',
      }),
    ].join('\n');
    const unrecorded = parseCodexHistory(secondPath);

    expect(outside.gitBranch).toBeUndefined();
    expect(unrecorded.gitBranch).toBeUndefined();
  });
});

describe('codex patches', () => {
  const applied = (changes: object): readonly HistoryEntry[] => {
    const path = [
      line('session_meta', {
        id: 'thread-p',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'custom_tool_call',
        call_id: 'call-1',
        name: 'shell',
        input: 'apply_patch',
      }),
      line('event_msg', {
        type: 'patch_apply_end',
        call_id: 'exec-1',
        changes,
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'call-1',
        output: 'Success',
      }),
    ].join('\n');
    return parseCodexHistory(path).entries;
  };

  const patchOf = (entries: readonly HistoryEntry[]): readonly PatchHunk[] => {
    const outcome = entries
      .flatMap((entry) => {
        return entry.kind === 'user' ? entry.outcomes : [];
      })[0];

    return outcome?.patch ?? [];
  };

  test('shows the change an edit made as the tool call that made it', () => {
    const hunks = patchOf(applied({
      '/repo/a.ts': {
        type: 'update',
        unified_diff: '@@ -2,3 +2,3 @@\n kept\n-gone\n+added\n',
      },
    }));

    expect(hunks[0]?.lines).toEqual([
      ' kept',
      '-gone',
      '+added',
    ]);

    expect(hunks[0]?.file).toBeUndefined();
  });

  test('names the file on every hunk when a patch touched more than one', () => {
    const hunks = patchOf(applied({
      '/repo/a.ts': {
        type: 'update',
        unified_diff: '@@ -1,1 +1,1 @@\n-a\n+A\n',
      },
      '/repo/b.ts': {
        type: 'update',
        unified_diff: '@@ -1,1 +1,1 @@\n-b\n+B\n',
      },
    }));

    const mapped = hunks
      .map((hunk) => {
        return hunk.file;
      });
    expect(mapped).toEqual(['/repo/a.ts', '/repo/b.ts']);
  });

  test('shows a written file whole and a removed one as taken away', () => {
    const repoNewApplied = applied({
      '/repo/new.ts': {
        type: 'add',
        content: 'first\nsecond',
      },
    });

    expect(patchOf(repoNewApplied)[0]?.lines).toEqual([
      '-',
      '+first',
      '+second',
    ]);

    const repoOldApplied = applied({
      '/repo/old.ts': {
        type: 'delete',
        content: 'gone',
      },
    });
    expect(patchOf(repoOldApplied)[0]?.lines).toEqual(['-gone', '+']);
  });

  test('adds no patch when the change recorded nothing', () => {
    const patch = patchOf(applied({
      '/repo/empty.ts': {
        type: 'add',
        content: '',
      },
    }));
    expect(patch).toEqual([]);

    const repoSilentPatch = patchOf(applied({ '/repo/silent.ts': { type: 'add' } }));
    expect(repoSilentPatch).toEqual([]);
  });

  test('adds no patch when the event named no files at all', () => {
    const path = [
      line('session_meta', {
        id: 'thread-p',
        cwd: '/repo',
      }),
      line('event_msg', {
        type: 'patch_apply_end',
        call_id: 'exec-1',
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'call-1',
        output: 'nothing',
      }),
    ].join('\n');
    const { entries } = parseCodexHistory(path);

    const patch = patchOf(entries);
    expect(patch).toEqual([]);
  });

  test('gives the patch to the call it belongs to and no other', () => {
    const path = [
      line('session_meta', {
        id: 'thread-p',
        cwd: '/repo',
      }),
      line('event_msg', {
        type: 'patch_apply_end',
        call_id: 'exec-1',
        changes: {
          '/repo/a.ts': {
            type: 'update',
            unified_diff: '@@ -1,1 +1,1 @@\n-old\n+new\n',
          },
        },
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'call-1',
        output: 'patched',
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'call-2',
        output: 'unrelated',
      }),
    ].join('\n');
    const { entries } = parseCodexHistory(path);
    const outcomes = entries
      .flatMap((entry) => {
        return entry.kind === 'user' ? entry.outcomes : [];
      });

    expect(outcomes[0]?.patch).toHaveLength(1);
    expect(outcomes[1]?.patch).toBeUndefined();
  });

  test('reads the diff out of an apply_patch call source and pairs it with the output', () => {
    const patch = [
      '*** Begin Patch',
      '*** Update File: /repo/dncr.ts',
      '-const a = 1;',
      '+const a = 2;',
      '*** End Patch',
    ].join('\\n');
    const path = [
      line('session_meta', {
        id: 'thread-ap',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'custom_tool_call',
        call_id: 'call-ap',
        name: 'exec',
        input: `const patch = "${patch}";\nawait tools.apply_patch({patch});`,
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'call-ap',
        output: 'Success. Updated the following files:\nM /repo/dncr.ts',
      }),
    ].join('\n');
    const { entries } = parseCodexHistory(path);
    const call = entries
      .find((entry) => {
        return entry.kind === 'assistant';
      });
    const outcome = entries
      .flatMap((entry) => {
        return entry.kind === 'user' ? entry.outcomes : [];
      })[0];

    expect(call?.kind === 'assistant' && call.blocks[0]?.blockType === 'tool-use'
      && call.blocks[0].call.input).toMatchObject({
      kind: 'file-edit',
      path: '/repo/dncr.ts',
    });

    expect(outcome?.patch?.[0]?.lines).toEqual(['-const a = 1;', '+const a = 2;']);
  });

  test('keeps a call-sourced patch for its own call when another finishes first', () => {
    const patch = [
      '*** Begin Patch',
      '*** Update File: /repo/order.ts',
      '-const a = 1;',
      '+const a = 2;',
      '*** End Patch',
    ].join('\\n');
    const path = [
      line('session_meta', {
        id: 'thread-order',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'custom_tool_call',
        call_id: 'patchcall',
        name: 'exec',
        input: `const patch = "${patch}";\nawait tools.apply_patch({patch});`,
      }),
      line('response_item', {
        type: 'custom_tool_call',
        call_id: 'shellcall',
        name: 'shell',
        input: 'ls',
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'shellcall',
        output: 'a.txt',
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'patchcall',
        output: 'Success',
      }),
    ].join('\n');
    const { entries } = parseCodexHistory(path);
    const byCall = new Map(entries
      .flatMap((entry) => {
        return entry.kind === 'user' ? entry.outcomes : [];
      })
      .map((outcome) => {
        const pair = [outcome.toolUseId, outcome] as const;
        return pair;
      }));

    expect(byCall.get('shellcall')?.patch).toBeUndefined();
    expect(byCall.get('patchcall')?.patch?.[0]?.lines).toEqual(['-const a = 1;', '+const a = 2;']);
  });
});

describe('codex exec command and output handling', () => {
  const run = (
    input: string,
    output: string | readonly OutputPart[],
  ): readonly HistoryEntry[] => {
    const path = [
      line('session_meta', {
        id: 's',
        cwd: '/repo',
      }),
      line('response_item', {
        type: 'custom_tool_call',
        call_id: 'e1',
        name: 'exec',
        input,
      }),
      line('response_item', {
        type: 'custom_tool_call_output',
        call_id: 'e1',
        output,
      }),
    ].join('\n');
    return parseCodexHistory(path).entries;
  };

  const toolCall = (entries: readonly HistoryEntry[]): ToolCall | undefined => {
    const turn = entries
      .find((entry) => {
        return entry.kind === 'assistant';
      });

    return turn?.kind === 'assistant' && turn.blocks[0]?.blockType === 'tool-use'
      ? turn.blocks[0].call
      : undefined;
  };

  const firstOutcome = (entries: readonly HistoryEntry[]): ToolOutcome | undefined => {
    return entries
      .flatMap((entry) => {
        return entry.kind === 'user' ? entry.outcomes : [];
      })[0];
  };

  test('keeps json output that is not shaped as an output field', () => {
    const outcome = run('tools.exec_command({"cmd":"x"})', '{"stdout":"hello","exit_code":0}');

    expect(firstOutcome(outcome)?.text)
      .toBe('{"stdout":"hello","exit_code":0}');

    const toolsExecOutcome = run('tools.exec_command({"cmd":"x"})', '[1,2,3]');
    expect(firstOutcome(toolsExecOutcome)?.text).toBe('[1,2,3]');
    const secondOutcome = run('tools.exec_command({"cmd":"x"})', '{"output":42}');
    expect(firstOutcome(secondOutcome)?.text).toBe('{"output":42}');
    const thirdOutcome = run('tools.exec_command({"cmd":"x"})', '{"output":"unwrapped"}');
    expect(firstOutcome(thirdOutcome)?.text).toBe('unwrapped');
  });

  test('reads the command past nested braces, and by either cmd or command', () => {
    const outcome = run(
      'tools.exec_command({"command":"whoami","opts":{"tty":true}})',
      'ok',
    );

    expect(toolCall(outcome)?.input).toMatchObject({
      kind: 'bash',
      command: 'whoami',
    });
  });

  test('leaves the command empty when the wrapper object is not JSON', () => {
    const outcome = run('tools.exec_command({not json})', 'ok');

    expect(toolCall(outcome)?.input)
      .toMatchObject({
        kind: 'bash',
        command: '',
      });
  });

  test('marks a failed script as an error and drops its banner', () => {
    const outcome = firstOutcome(run('tools.exec_command({"cmd":"false"})', [
      {
        type: 'input_text',
        text: 'Script failed\nWall time 0.0 seconds\nOutput:\n',
      },
      {
        type: 'input_text',
        text: 'boom',
      },
    ]));

    expect(outcome).toMatchObject({
      status: 'error',
      text: 'boom',
    });
  });

  test('shows an empty result as no text', () => {
    const outcome = run('tools.exec_command({"cmd":"true"})', '');
    expect(firstOutcome(outcome)?.text).toBeUndefined();
  });
});
