import {
  describe,
  expect,
  test,
} from 'vitest';

import { parseHistoryLine } from './parserUtils';

import type { ToolCallInput } from '../../history/types';
import type {
  RawHistoryLine,
  RawToolInput,
  RawToolResultBlock,
} from '../../history/utils/claudeRawUtils';

const line = (fields: RawHistoryLine): string => {
  return JSON.stringify(fields);
};

const parseFields = (fields: RawHistoryLine) => {
  const secondLine = line(fields);
  return parseHistoryLine(secondLine);
};

describe('parseHistoryLine', () => {
  test('returns undefined for blank, malformed, non-object and unrendered lines', () => {
    const historyLine = parseHistoryLine('');
    expect(historyLine).toBeUndefined();
    const notJsonHistoryLine = parseHistoryLine('{not json');
    expect(notJsonHistoryLine).toBeUndefined();
    const secondHistoryLine = parseHistoryLine('42');
    expect(secondHistoryLine).toBeUndefined();

    const fields = parseFields({
      type: 'file-history-snapshot',
      uuid: 'u1',
      timestamp: 't1',
    });

    expect(
      fields,
    ).toBeUndefined();

    const summaryFields = parseFields({ type: 'summary' });
    expect(summaryFields).toBeUndefined();
  });

  const EXPECTED_ENTRY_6 = {
    kind: 'user',
    uuid: 'u1',
    timestamp: '2026-01-01T00:00:00Z',
    sidechain: true,
    meta: false,
    text: 'hello there',
    command: undefined,
    outcomes: [],
  };

  test('parses a plain user turn', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: '2026-01-01T00:00:00Z',
      isSidechain: true,
      message: {
        role: 'user',
        content: 'hello there',
      },
    });

    expect(entry).toEqual(EXPECTED_ENTRY_6);
  });

  test('extracts a slash command label and drops the tagged text', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          '<command-name>/rename</command-name>',
          '<command-message>rename</command-message>',
          '<command-args>new name</command-args>',
        ].join('\n'),
      },
    });

    expect(entry).toMatchObject({
      kind: 'user',
      text: '',
      command: '/rename new name',
    });
  });

  test('unwraps a local command echo and marks it meta even without the flag', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: '<local-command-stdout>done</local-command-stdout>',
      },
    });

    expect(entry).toMatchObject({
      meta: true,
      text: 'done',
    });
  });

  test('drops a turn that held only slash command scaffolding', () => {
    const caveat = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      isMeta: true,
      message: {
        role: 'user',
        content: '<local-command-caveat>Caveat: generated while running a command.</local-command-caveat>',
      },
    });
    const emptyEcho = parseFields({
      type: 'user',
      uuid: 'u2',
      timestamp: 't2',
      message: {
        role: 'user',
        content: '<local-command-stdout></local-command-stdout>',
      },
    });

    expect(caveat).toBeUndefined();
    expect(emptyEcho).toBeUndefined();
  });

  test('keeps a slash command as its chip with no leftover tagged text', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          '<command-name>/clear</command-name>',
          '            <command-message>clear</command-message>',
          '            <command-args></command-args>',
        ].join('\n'),
      },
    });

    expect(entry).toMatchObject({
      command: '/clear',
      text: '',
      meta: false,
    });

    expect(entry?.kind === 'user' && entry.injectedText).toBeUndefined();
  });

  test('separates injected context appended to a real user message', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          'Fix all of these.',
          '<recommended_plugins>',
          'plugin catalog',
          '</recommended_plugins>',
          '<environment_context>',
          'workspace details',
          '</environment_context>',
        ].join('\n'),
      },
    });

    expect(entry).toMatchObject({
      kind: 'user',
      meta: false,
      text: 'Fix all of these.',
      injectedText: [
        '<recommended_plugins>',
        'plugin catalog',
        '</recommended_plugins>',
        '<environment_context>',
        'workspace details',
        '</environment_context>',
      ].join('\n'),
    });
  });

  test('files a skill payload under injected context rather than the message', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          'Base directory for this skill: /repo/plugins/x/skills/x',
          '',
          '# X',
          '',
          '- do the thing',
        ].join('\n'),
      },
    });

    expect(entry).toMatchObject({
      kind: 'user',
      meta: true,
      text: '',
      injectedText: 'Base directory for this skill: /repo/plugins/x/skills/x\n\n# X\n\n- do the thing',
    });
  });

  test('falls back to empty identity fields when absent', () => {
    const entry = parseFields({
      type: 'user',
      isMeta: true,
      message: {
        role: 'user',
        content: 'no ids here',
      },
    });

    expect(entry).toMatchObject({
      uuid: '',
      timestamp: '',
      meta: true,
    });
  });

  test('returns undefined for user lines without a payload', () => {
    const fields = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
    });
    expect(fields).toBeUndefined();
  });

  test('collects text parts across user content blocks', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'first part',
          },
          {
            type: 'text',
            text: 'second part',
          },
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/png',
              data: 'aaa',
            },
          },
        ],
      },
    });

    expect(entry).toMatchObject({
      kind: 'user',
      text: 'first part\n\nsecond part',
    });
  });

  test('parses a failed tool result with string content', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [{
          type: 'tool_result',
          tool_use_id: 'tu1',
          content: 'boom',
          is_error: true,
        }],
      },
    });

    expect(entry).toMatchObject({
      kind: 'user',
      outcomes: [{
        toolUseId: 'tu1',
        status: 'error',
        text: 'boom',
      }],
    });
  });

  const EXPECTED_ENTRY_5 = {
    outcomes: [
      {
        toolUseId: 'tu1',
        status: 'interrupted',
        filePath: '/srv/private/a.ts',
        stdout: 'out',
        stderr: 'err',
        patch: [{
          oldStart: 1,
          oldLines: 2,
          newStart: 1,
          newLines: 3,
          lines: ['-a', '+b'],
        }],
      },
    ],
  };

  test('enriches an outcome with the structured side channel', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      toolUseResult: {
        filePath: '/srv/private/a.ts',
        stdout: 'out',
        stderr: 'err',
        interrupted: true,
        structuredPatch: [
          {
            oldStart: 1,
            oldLines: 2,
            newStart: 1,
            newLines: 3,
            lines: ['-a', '+b'],
          },
          {
            oldStart: 9,
            oldLines: 0,
            newStart: 9,
            newLines: 0,
          },
        ],
      },
      message: {
        role: 'user',
        content: [{
          type: 'tool_result',
          tool_use_id: 'tu1',
          content: '',
        }],
      },
    });

    expect(entry).toMatchObject(EXPECTED_ENTRY_5);
  });

  const EXPECTED_ENTRY_4 = {
    outcomes: [{
      toolUseId: 'tu1',
      images: [{
        mediaType: 'image/jpeg',
        data: 'zzz',
        url: undefined,
      }],
    }],
  };

  test('keeps image parts and skips sources without a media type', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tu1',
            content: [
              {
                type: 'image',
                source: {
                  media_type: 'image/jpeg',
                  data: 'zzz',
                },
              },
              { type: 'tool_reference' },
            ],
          },
        ],
      },
    });

    expect(entry).toMatchObject(EXPECTED_ENTRY_4);
  });

  const EXPECTED_ENTRY_3 = {
    outcomes: [
      {
        toolUseId: 'tu1',
        status: 'ok',
        filePath: undefined,
      },
      {
        toolUseId: 'tu2',
        status: 'ok',
      },
    ],
  };

  test('ignores the side channel when several results share one line', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      toolUseResult: {
        filePath: '/srv/private/a.ts',
        interrupted: true,
      },
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tu1',
            content: 'one',
          },
          {
            type: 'tool_result',
            tool_use_id: 'tu2',
            content: 'two',
          },
        ],
      },
    });

    expect(entry).toMatchObject(EXPECTED_ENTRY_3);
  });
});

describe('assistant turns', () => {
  const EXPECTED_ENTRY_2 = {
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't1',
    sidechain: false,
    model: 'claude-sonnet-5',
    stopReason: 'end_turn',
    usage: {
      inputTokens: 10,
      outputTokens: 20,
      cacheCreationTokens: 5,
      cacheReadTokens: 7,
    },
    costUsd: 0.5,
    durationMs: 1200,
    blocks: [{
      blockType: 'text',
      text: 'answer',
    }],
  };

  test('maps usage metrics and cost fields', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      costUSD: 0.5,
      durationMs: 1200,
      message: {
        role: 'assistant',
        model: 'claude-sonnet-5',
        stop_reason: 'end_turn',
        usage: {
          input_tokens: 10,
          output_tokens: 20,
          cache_creation_input_tokens: 5,
          cache_read_input_tokens: 7,
        },
        content: [{
          type: 'text',
          text: 'answer',
        }],
      },
    });

    expect(entry).toEqual(EXPECTED_ENTRY_2);
  });

  test('drops blank text and thinking blocks but keeps redacted ones', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'text',
            text: '',
          },
          {
            type: 'thinking',
            thinking: '',
          },
          {
            type: 'redacted_thinking',
            data: 'x',
          },
        ],
      },
    });

    expect(entry).toMatchObject({ blocks: [{ blockType: 'redacted' }] });
  });

  test('returns undefined without a payload and skips unknown tool calls', () => {
    const fields = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
    });
    expect(fields).toBeUndefined();

    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          name: 'Bash',
        }],
      },
    });

    expect(entry).toMatchObject({ blocks: [] });
  });
});

describe('system and summary lines', () => {
  const EXPECTED_WITH_CONTENT = {
    kind: 'system',
    uuid: 's1',
    timestamp: 't1',
    sidechain: false,
    level: 'info',
    subtype: 'away_summary',
    text: 'hooks finished',
  };

  test('keeps a system line that carries content', () => {
    const withContent = parseFields({
      type: 'system',
      uuid: 's1',
      timestamp: 't1',
      subtype: 'away_summary',
      level: 'info',
      content: 'hooks finished',
    });

    expect(withContent).toEqual(EXPECTED_WITH_CONTENT);

    const fields = parseFields({
      type: 'system',
      content: 'a bare notice',
    });

    expect(fields).toMatchObject({
      kind: 'system',
      uuid: '',
      timestamp: '',
      text: 'a bare notice',
    });
  });

  test('unwraps a local-command system echo and drops it when empty', () => {
    const withText = parseFields({
      type: 'system',
      uuid: 's1',
      timestamp: 't1',
      subtype: 'local_command',
      level: 'info',
      content: '<local-command-stdout>Set effort to xhigh</local-command-stdout>',
    });
    const empty = parseFields({
      type: 'system',
      uuid: 's2',
      timestamp: 't2',
      subtype: 'local_command',
      level: 'info',
      content: '<local-command-stdout></local-command-stdout>',
    });

    expect(withText).toMatchObject({
      kind: 'system',
      text: 'Set effort to xhigh',
    });

    expect(empty).toBeUndefined();
  });

  test('drops a system line that carries no content of its own', () => {
    const fields = parseFields({
      type: 'system',
      uuid: 's3',
      timestamp: 't3',
      subtype: 'turn_duration',
    });
    expect(fields).toBeUndefined();

    const systemFields = parseFields({
      type: 'system',
      uuid: 's4',
      timestamp: 't4',
      subtype: 'stop_hook_summary',
      level: 'suggestion',
    });
    expect(systemFields).toBeUndefined();

    const secondFields = parseFields({
      type: 'system',
      uuid: 's5',
      timestamp: 't5',
      isSidechain: true,
    });
    expect(secondFields).toBeUndefined();
  });

  test('parses a summary line and drops empty summaries', () => {
    const fields = parseFields({
      type: 'summary',
      summary: 'A chat about diffs',
    });

    expect(fields).toEqual({
      kind: 'summary',
      text: 'A chat about diffs',
    });

    const summaryFields = parseFields({
      type: 'summary',
      summary: '',
    });
    expect(summaryFields).toBeUndefined();
  });
});

describe('todo and task parsing through full lines', () => {
  const EXPECTED_BLOCK_2 = {
    blockType: 'tool-use',
    call: {
      id: 'tu1',
      name: 'TodoWrite',
      input: {
        kind: 'todo-write',
        todos: [{
          content: 'ship it',
          status: 'in_progress',
          activeForm: 'shipping',
        }],
      },
    },
  };

  test('maps TodoWrite todos and drops empty entries', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'tu1',
            name: 'TodoWrite',
            input: {
              todos: [
                {
                  content: 'ship it',
                  status: 'in_progress',
                  activeForm: 'shipping',
                },
                {
                  content: '',
                  status: 'pending',
                },
              ],
            },
          },
        ],
      },
    });

    const block = entry?.kind === 'assistant' ? entry.blocks[0] : undefined;

    expect(block).toMatchObject(EXPECTED_BLOCK_2);
  });

  const EXPECTED_BLOCK = {
    call: {
      input: {
        kind: 'generic',
        title: 'NotebookEdit',
        rows: [
          {
            label: 'file',
            value: '/n.ipynb',
          },
          {
            label: 'query',
            value: 'cell',
          },
          {
            label: 'limit',
            value: '5',
          },
          {
            label: 'offset',
            value: '10',
          },
        ],
      },
    },
  };

  test('builds generic rows from recognised scalar fields plus numeric paging', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'tool_use',
            id: 'tu1',
            name: 'NotebookEdit',
            input: {
              file_path: '/n.ipynb',
              query: 'cell',
              limit: 5,
              offset: 10,
            },
          },
        ],
      },
    });

    const block = entry?.kind === 'assistant' ? entry.blocks[0] : undefined;

    expect(block).toMatchObject(EXPECTED_BLOCK);
  });
});

describe('every dedicated tool input kind through full lines', () => {
  const callInput = (name: string, input: RawToolInput): ToolCallInput | undefined => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'tu1',
          name,
          input,
        }],
      },
    });

    if (entry?.kind !== 'assistant') {
      return undefined;
    }

    const block = entry.blocks.at(0);

    return block?.blockType === 'tool-use' ? block.call.input : undefined;
  };

  const EXPECTED_CALL_INPUT = {
    kind: 'multi-edit',
    path: '/f',
    edits: [
      {
        oldString: 'a',
        newString: 'b',
        replaceAll: false,
      },
      {
        oldString: '',
        newString: '',
        replaceAll: true,
      },
    ],
  };

  test('routes each known tool name', () => {
    const bashCallInput = callInput('Bash', { command: 'ls' });
    expect(bashCallInput).toMatchObject({ kind: 'bash' });

    const writeCallInput = callInput('Write', {
      file_path: '/f',
      content: 'x',
    });

    expect(writeCallInput).toMatchObject({
      kind: 'file-write',
      path: '/f',
    });

    const editCallInput = callInput('Edit', {
      file_path: '/f',
      old_string: 'o',
      new_string: 'n',
      replace_all: true,
    });

    expect(editCallInput).toEqual({
      kind: 'file-edit',
      path: '/f',
      oldString: 'o',
      newString: 'n',
      replaceAll: true,
    });

    const multiEditCallInput = callInput('MultiEdit', {
      file_path: '/f',
      edits: [
        {
          old_string: 'a',
          new_string: 'b',
        },
        {
          old_string: '',
          new_string: '',
          replace_all: true,
        },
      ],
    });

    expect(
      multiEditCallInput,
    ).toEqual(EXPECTED_CALL_INPUT);

    const readCallInput = callInput('Read', { file_path: '/r' });

    expect(readCallInput).toEqual({
      kind: 'file-read',
      path: '/r',
    });

    const globCallInput = callInput('Glob', {
      pattern: '*.ts',
      path: '/src',
    });

    expect(globCallInput).toEqual({
      kind: 'search-files',
      tool: 'glob',
      pattern: '*.ts',
      searchPath: '/src',
    });

    const grepCallInput = callInput('Grep', { pattern: 'x' });

    expect(grepCallInput).toEqual({
      kind: 'search-files',
      tool: 'grep',
      pattern: 'x',
      searchPath: undefined,
    });

    const webSearchCallInput = callInput('WebSearch', { query: 'q' });

    expect(webSearchCallInput).toEqual({
      kind: 'web-search',
      query: 'q',
    });

    const webFetchCallInput = callInput('WebFetch', {
      url: 'https://x',
      prompt: 'sum',
    });

    expect(webFetchCallInput).toEqual({
      kind: 'web-fetch',
      url: 'https://x',
      prompt: 'sum',
    });

    const todoWriteCallInput = callInput('TodoWrite', {});

    expect(todoWriteCallInput).toEqual({
      kind: 'todo-write',
      todos: [],
    });

    const taskCallInput = callInput('Task', {
      subagent_type: 'scout',
      description: 'd',
    });

    expect(taskCallInput).toEqual({
      kind: 'task',
      agentType: 'scout',
      description: 'd',
      prompt: undefined,
    });

    const skillCallInput = callInput('Skill', {
      skill: 'code-review',
      prompt: 'look at the diff',
    });

    expect(skillCallInput).toEqual({
      kind: 'skill',
      skill: 'code-review',
      prompt: 'look at the diff',
    });
  });

  const EXPECTED_MAP = [
    'file',
    'path',
    'pattern',
    'query',
    'url',
    'command',
    'description',
    'prompt',
    'skill',
    'limit',
    'offset',
  ];

  test('generic rows cover every candidate slot and skip empties', () => {
    const filled = callInput('Mystery', {
      file_path: '/p',
      path: '/p2',
      pattern: '*',
      query: 'qq',
      url: 'https://u',
      command: 'c',
      description: 'd',
      prompt: 'pp',
      skill: 'sk',
      limit: 3,
      offset: 4,
    });

    if (filled?.kind !== 'generic') {
      throw new Error('expected a generic call');
    }

    const mapped = filled.rows
      .map((row) => {
        return row.label;
      });
    expect(mapped).toEqual(EXPECTED_MAP);

    const empty = callInput('Mystery', {});

    if (empty?.kind !== 'generic') {
      throw new Error('expected a generic call');
    }

    expect(empty.rows).toEqual([]);
  });
});

describe('primitive JSON lines', () => {
  test('rejects arrays and scalars as history lines', () => {
    const historyLine = parseHistoryLine('[1,2]');
    expect(historyLine).toBeUndefined();
    const justTextHistoryLine = parseHistoryLine('"just text"');
    expect(justTextHistoryLine).toBeUndefined();
    const nullHistoryLine = parseHistoryLine('null');
    expect(nullHistoryLine).toBeUndefined();
  });
});

describe('unknown assistant blocks', () => {
  test('skips block types it does not render', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a9',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'image',
            source: {
              media_type: 'image/png',
              data: 'z',
            },
          },
          {
            type: 'text',
            text: 'visible',
          },
        ],
      },
    });

    expect(entry?.kind === 'assistant' && entry.blocks
      .every((b) => {
        return b.blockType !== 'tool-use';
      })).toBe(true);
  });
});

describe('parser fallback arms', () => {
  const EXPECTED_ENTRY = {
    kind: 'assistant',
    usage: {
      inputTokens: 5,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    },
  };

  test('zero-fills partial usage payloads', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [],
        usage: { input_tokens: 5 },
      },
    });

    expect(entry).toMatchObject(EXPECTED_ENTRY);
  });

  test('treats string assistant content as having no blocks', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a2',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: 'plain text body',
      },
    });

    expect(entry).toMatchObject({
      kind: 'assistant',
      blocks: [],
    });
  });

  test('labels anonymous tool calls and defaults todo statuses', () => {
    const anon = parseFields({
      type: 'assistant',
      uuid: 'a3',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'x1',
          input: { command: 'ls' },
        }],
      },
    });
    const named = parseFields({
      type: 'assistant',
      uuid: 'a4',
      timestamp:
        't',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'x2',
          name: 'TodoWrite',
          input: {
            todos: [{ content: 'step' }],
          },
        }],
      },
    });

    const anonBlock = anon?.kind === 'assistant' ? anon.blocks.at(0) : undefined;
    const namedBlock = named?.kind === 'assistant' ? named.blocks.at(0) : undefined;

    expect(anonBlock?.blockType === 'tool-use' && anonBlock.call.name).toBe('unknown');

    expect(
      namedBlock?.blockType === 'tool-use' && namedBlock.call.input.kind === 'todo-write'
        ? namedBlock.call.input.todos.at(0)?.status
        : '',
    ).toBe('pending');
  });

  test('defaults edit fields when the input omits them', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a5',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'x3',
          name: 'Edit',
          input: {},
        }],
      },
    });
    const block = entry?.kind === 'assistant' ? entry.blocks.at(0) : undefined;

    expect(block?.blockType === 'tool-use' && block.call.input).toEqual({
      kind: 'file-edit',
      path: '',
      oldString: '',
      newString: '',
      replaceAll: false,
    });
  });

  test('ignores a string side channel and lets error beat interrupted', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u9',
      timestamp: 't',
      toolUseResult: 'plain string result',
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tuE',
            content: [{
              type: 'text',
              text: 'part text',
            }],
            is_error: true,
          },
        ],
      },
    });

    expect(entry?.kind === 'user' && entry.outcomes.at(0)).toMatchObject({
      status: 'error',
      text: 'part text',
      stdout: undefined,
    });
  });
});

describe('absent-field fallbacks across the parser', () => {
  const callInputOf = (name: string): ToolCallInput => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'tu',
          name,
        }],
      },
    });

    if (entry?.kind !== 'assistant') {
      throw new Error('no turn');
    }

    const block = entry.blocks.at(0);

    if (block?.blockType !== 'tool-use') {
      throw new Error('no tool call');
    }

    return block.call.input;
  };

  test('every tool kind tolerates a completely empty input object', () => {
    const callInput = callInputOf('Bash');

    expect(callInput).toEqual({
      kind: 'bash',
      command: '',
      description: undefined,
    });

    const writeCallInput = callInputOf('Write');

    expect(writeCallInput).toEqual({
      kind: 'file-write',
      path: '',
      content: '',
    });

    const editCallInput = callInputOf('Edit');

    expect(editCallInput).toEqual({
      kind: 'file-edit',
      path: '',
      oldString: '',
      newString: '',
      replaceAll: false,
    });

    const multiEditCallInput = callInputOf('MultiEdit');

    expect(multiEditCallInput).toEqual({
      kind: 'multi-edit',
      path: '',
      edits: [],
    });

    const readCallInput = callInputOf('Read');

    expect(readCallInput).toEqual({
      kind: 'file-read',
      path: '',
    });

    const globCallInput = callInputOf('Glob');

    expect(globCallInput).toEqual({
      kind: 'search-files',
      tool: 'glob',
      pattern: '',
      searchPath: undefined,
    });

    const grepCallInput = callInputOf('Grep');

    expect(grepCallInput).toEqual({
      kind: 'search-files',
      tool: 'grep',
      pattern: '',
      searchPath: undefined,
    });

    const webSearchCallInput = callInputOf('WebSearch');

    expect(webSearchCallInput).toEqual({
      kind: 'web-search',
      query: '',
    });

    const webFetchCallInput = callInputOf('WebFetch');

    expect(webFetchCallInput).toEqual({
      kind: 'web-fetch',
      url: '',
      prompt: undefined,
    });

    const todoWriteCallInput = callInputOf('TodoWrite');

    expect(todoWriteCallInput).toEqual({
      kind: 'todo-write',
      todos: [],
    });

    const taskCallInput = callInputOf('Task');

    expect(taskCallInput).toEqual({
      kind: 'task',
      agentType: undefined,
      description: undefined,
      prompt:
        undefined,
    });
  });

  test('usage falls back field-by-field when only cache reads exist', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a',
      timestamp: 't',
      message: {
        role: 'assistant',
        usage: { cache_read_input_tokens: 9 },
        content: [],
      },
    });

    expect(entry?.kind === 'assistant' && entry.usage).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 9,
    });
  });

  test('outcome parts survive missing identifiers, text and image payloads', () => {
    const entry = parseFields({
      type: 'user',
      timestamp: 't',
      message: {
        role: 'user',
        content: [
          {
            type: 'tool_result',
            content: [{ type: 'text' }, { type: 'image' }],
          },
          {
            type: 'tool_result',
            content: [],
          },
        ],
      },
    });

    const outcomes = entry?.kind === 'user' ? entry.outcomes : [];

    expect(outcomes.at(0)?.toolUseId).toBe('');
    expect(outcomes.at(1)?.text).toBeUndefined();
    expect(outcomes.at(1)?.patch).toBeUndefined();
  });

  test('patch hunks fall back to line counts when positions are absent', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u',
      timestamp: 't',
      toolUseResult: { structuredPatch: [{ lines: ['-x', '+y'] }] },
      message: {
        role: 'user',
        content: [{
          type: 'tool_result',
          tool_use_id: 'tuP',
          content: '',
        }],
      },
    });

    const outcomes = entry?.kind === 'user' ? entry.outcomes : [];

    const item = outcomes
      .at(0)
      ?.patch?.at(0);

    expect(item).toEqual({
      oldStart: 0,
      oldLines: 2,
      newStart: 0,
      newLines: 2,
      lines: ['-x', '+y'],
    });
  });

  test('slash commands without args keep just the name', () => {
    const entry = parseFields({
      type:
        'user',
      uuid: 'u',
      timestamp: 't',
      message: {
        role: 'user',
        content:
          '<command-name>/clear</command-name>\n<command-message>clear</command-message>',
      },
    });

    expect(entry?.kind === 'user' && entry.command).toBe('/clear');
  });

  test('text-bearing blocks tolerate missing text keys and identity fields', () => {
    const user = parseFields({
      type: 'user',
      message: {
        role: 'user',
        content: [{ type: 'text' }],
      },
    });
    const assistant = parseFields({
      type: 'assistant',
      message: {
        role: 'assistant',
        content: [{ type: 'text' }, { type: 'thinking' }],
      },
    });
    const system = parseFields({ type: 'system' });

    expect(user?.kind === 'user' && user.text).toBe('');
    expect(assistant?.kind === 'assistant' && assistant.uuid && assistant.timestamp).toBe('');

    if (assistant?.kind !== 'assistant') {
      throw new Error('no turn');
    }

    expect(assistant.blocks).toEqual([]);
    expect(system).toBeUndefined();
  });
});

describe('final parser arms', () => {
  test('handles absent content, todo keys, edit keys and bare tool results', () => {
    const noContent = parseFields({
      type: 'assistant',
      uuid: 'a',
      timestamp: 't',
      message: { role: 'assistant' },
    });

    expect(noContent?.kind === 'assistant'
      && noContent.blocks).toEqual([]);

    const todos = parseFields({
      type: 'assistant',
      uuid: 'b',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 't',
          name: 'TodoWrite',
          input: { todos: [{}] },
        }],
      },
    });
    const todoBlock = todos?.kind === 'assistant' ? todos.blocks.at(0) : undefined;

    expect(todoBlock?.blockType === 'tool-use' && todoBlock.call.input.kind === 'todo-write'
      ? todoBlock.call.input.todos
      : []).toEqual([]);

    const multiEdit = parseFields({
      type: 'assistant',
      uuid: 'c',
      timestamp: 't',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'm',
          name: 'MultiEdit',
          input: { edits: [{}] },
        }],
      },
    });
    const multiBlock = multiEdit?.kind === 'assistant' ? multiEdit.blocks.at(0) : undefined;

    expect(multiBlock?.blockType === 'tool-use' && multiBlock.call.input.kind === 'multi-edit'
      ? multiBlock.call.input.edits
      : []).toEqual([{
      oldString: '',
      newString: '',
      replaceAll: false,
    }]);

    const bare = parseFields({
      type: 'user',
      uuid: 'u',
      timestamp: 't',
      message: {
        role: 'user',
        content: [{ type: 'tool_result' }],
      },
      toolUseResult: 'string side channel ignored',
    });

    expect(bare?.kind === 'user' && bare.outcomes.at(0)).toMatchObject({
      toolUseId: '',
      status: 'ok',
      text: undefined,
    });

    const leveledSystem = parseFields({
      type: 'system',
      uuid: 's',
      timestamp: 'ts',
      level: 'warn',
      subtype: 'hook',
    });

    expect(leveledSystem).toBeUndefined();
  });
});

describe('mcp and server tool blocks', () => {
  test('keeps the declared server name on an mcp tool use', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a1',
      timestamp: 't1',
      message: {
        role: 'assistant',
        content: [{
          type: 'mcp_tool_use',
          id: 'm1',
          name: 'search',
          server_name: 'linear',
          input: { query: 'open bugs' },
        }],
      },
    });

    if (entry?.kind !== 'assistant') {
      throw new Error('expected an assistant entry');
    }

    const block = entry.blocks[0];

    if (block?.blockType !== 'tool-use') {
      throw new Error('expected a tool-use block');
    }

    expect(block.call.serverName).toBe('linear');

    expect(block.call.input).toEqual({
      kind: 'generic',
      title: 'search',
      rows: [{
        label: 'query',
        value: 'open bugs',
      }],
    });
  });

  test('parses the built-in web tools by their server-side names', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a2',
      timestamp: 't2',
      message: {
        role: 'assistant',
        content: [
          {
            type: 'server_tool_use',
            id: 's1',
            name: 'web_search',
            input: { query: 'css grid' },
          },
          {
            type: 'server_tool_use',
            id: 's2',
            name: 'web_fetch',
            input: {
              url: 'https://example.com',
              prompt: 'summarise',
            },
          },
        ],
      },
    });

    if (entry?.kind !== 'assistant') {
      throw new Error('expected an assistant entry');
    }

    const kinds = entry.blocks
      .map((block) => {
        return block.blockType === 'tool-use' ? block.call.input.kind : block.blockType;
      });

    expect(kinds).toEqual(['web-search', 'web-fetch']);
  });

  test('lists untyped generic input keys once and skips the empty ones', () => {
    const entry = parseFields({
      type: 'assistant',
      uuid: 'a3',
      timestamp: 't3',
      message: {
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'g1',
          name: 'Unknown',
          input: {
            query: 'typed away',
            todos: [{
              content: 'ship',
              status: 'pending',
            }],
            content: '',
          },
        }],
      },
    });

    if (entry?.kind !== 'assistant') {
      throw new Error('expected an assistant entry');
    }

    const block = entry.blocks[0];

    if (block?.blockType !== 'tool-use' || block.call.input.kind !== 'generic') {
      throw new Error('expected a generic tool-use block');
    }

    const mapped = block.call.input.rows
      .map((row) => {
        return row.label;
      });
    expect(mapped).toEqual(['query', 'todos']);
  });
});

describe('mcp and web tool results', () => {
  const outcomeOf = (content: RawToolResultBlock['content'], type: RawToolResultBlock['type']) => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [{
          type,
          tool_use_id: 'r1',
          content,
        }],
      },
    });

    return entry?.kind === 'user' ? entry.outcomes[0]?.text : undefined;
  };

  test('flattens a web search result into titles, urls and ages', () => {
    const outcome = outcomeOf(
      [{
        type: 'web_search_result',
        title: 'Example',
        url: 'https://example.com',
        page_age: '2 days',
      }],
      'web_search_tool_result',
    );
    expect(outcome).toBe('Example\nhttps://example.com\n2 days');
  });

  test('reads a single result object, its string content and its nested parts', () => {
    const outcome = outcomeOf({
      type: 'web_fetch_result',
      content: 'plain body',
    }, 'web_fetch_tool_result');
    expect(outcome).toBe('plain body');

    const mcpResultOutcome = outcomeOf({
      type: 'mcp_result',
      content: { text: 'nested text' },
    }, 'mcp_tool_result');
    expect(mcpResultOutcome).toBe('nested text');

    const secondOutcome = outcomeOf({
      type: 'mcp_result',
      content: [{
        type: 'text',
        text: 'listed text',
      }],
    }, 'mcp_tool_result');
    expect(secondOutcome).toBe('listed text');

    const thirdOutcome = outcomeOf({ type: 'mcp_result' }, 'mcp_tool_result');
    expect(thirdOutcome).toBeUndefined();
  });
});

describe('pasted images on a user turn', () => {
  test('keeps a screenshot pasted beside the text', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u1',
      timestamp: 't1',
      message: {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'look at this',
          },
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/png',
              data: 'QUJD',
            },
          },
        ],
      },
    });

    if (entry?.kind !== 'user') {
      throw new Error('expected a user entry');
    }

    expect(entry.text).toBe('look at this');

    expect(entry.images).toEqual([{
      mediaType: 'image/png',
      data: 'QUJD',
      url: undefined,
    }]);
  });

  test('leaves images off a turn that has none, and skips a sourceless block', () => {
    const entry = parseFields({
      type: 'user',
      uuid: 'u2',
      timestamp: 't2',
      message: {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'no pictures',
          },
          { type: 'image' },
        ],
      },
    });

    if (entry?.kind !== 'user') {
      throw new Error('expected a user entry');
    }

    expect(entry.images).toBeUndefined();
  });
});
