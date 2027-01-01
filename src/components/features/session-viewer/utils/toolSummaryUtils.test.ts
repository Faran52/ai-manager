import { toolSummary } from './toolSummaryUtils';

import type {
  ToolCall,
  ToolCallInput,
  ToolOutcome,
} from '@services/history/historyService';

const call = (name: string, input: ToolCallInput, serverName?: string): ToolCall => {
  const toolCall: ToolCall = {
    id: 'c1',
    name,
    ...(serverName == null ? {} : { serverName }),
    input,
  };
  return toolCall;
};

test('names an mcp call by its tool and server', () => {
  const searchToolSummary = toolSummary(call('search', {
    kind: 'generic',
    title: 'search',
    rows: [],
  }, 'linear'));

  expect(searchToolSummary).toEqual({
    label: 'search',
    detail: 'linear',
    tone: 'plug',
  });
});

test('shows a read as its basename and window', () => {
  const readCall = call('Read', {
    kind: 'file-read',
    path: '/repo/src/auth.ts',
    offset: 1,
    limit: 80,
  });
  expect(toolSummary(readCall).detail).toBe('auth.ts (L1–81)');

  const secondCall = call('Read', {
    kind: 'file-read',
    path: '/repo/src/auth.ts',
  });
  expect(toolSummary(secondCall).detail).toBe('auth.ts');

  const thirdCall = call('Read', {
    kind: 'file-read',
    path: '/repo/src/auth.ts',
    limit: 40,
  });
  expect(toolSummary(thirdCall).detail).toBe('auth.ts (L1–41)');

  const fourthCall = call('Read', {
    kind: 'file-read',
    path: '/repo/src/auth.ts',
    offset: 20,
  });
  expect(toolSummary(fourthCall).detail).toBe('auth.ts (L20–)');
});

test('strips trailing slashes and keeps a bare name whole', () => {
  const writeCall = call('Write', {
    kind: 'file-write',
    path: '/repo/src/',
    content: '',
  });
  expect(toolSummary(writeCall).detail).toBe('src');

  const secondCall = call('Write', {
    kind: 'file-write',
    path: 'notes.md',
    content: '',
  });
  expect(toolSummary(secondCall).detail).toBe('notes.md');
});

test('adds the line totals an edit produced', () => {
  const patched: ToolOutcome = {
    toolUseId: 'c1',
    status: 'ok',
    images: [],
    patch: [{
      oldStart: 1,
      oldLines: 2,
      newStart: 1,
      newLines: 3,
      lines: [
        '-old',
        '+new',
        '+extra',
        ' kept',
      ],
    }],
  };

  const editCall = call('Edit', {
    kind: 'file-edit',
    path: '/repo/a.ts',
    oldString: 'x',
    newString: 'y',
    replaceAll: false,
  });
  expect(toolSummary(editCall, patched).detail).toBe('a.ts · +2 −1');
});

test('omits totals when the edit has no patch or an empty one', () => {
  const edit: ToolCallInput = {
    kind: 'file-edit',
    path: '/repo/a.ts',
    oldString: 'x',
    newString: 'y',
    replaceAll: false,
  };

  const editCall = call('Edit', edit);
  expect(toolSummary(editCall).detail).toBe('a.ts');

  const secondCall = call('Edit', edit);

  expect(toolSummary(secondCall, {
    toolUseId: 'c1',
    status: 'ok',
    images: [],
    patch: [{
      oldStart: 1,
      oldLines: 1,
      newStart: 1,
      newLines: 1,
      lines: [' kept'],
    }],
  }).detail).toBe('a.ts');
});

test('counts the edits in a multi-edit', () => {
  const multiEditCall = call('MultiEdit', {
    kind: 'multi-edit',
    path: '/repo/a.ts',
    edits: [
      {
        oldString: '1',
        newString: '2',
        replaceAll: false,
      },
      {
        oldString: '3',
        newString: '4',
        replaceAll: false,
      },
    ],
  });
  expect(toolSummary(multiEditCall).detail).toBe('a.ts · ×2');
});

test('shows a search pattern with and without its folder', () => {
  const grepToolSummary = toolSummary(call('Grep', {
    kind: 'search-files',
    tool: 'grep',
    pattern: 'session',
    searchPath: '/repo/src',
  }));

  expect(grepToolSummary).toEqual({
    label: 'Grep',
    detail: 'session · src',
    tone: 'search',
  });

  const globCall = call('Glob', {
    kind: 'search-files',
    tool: 'glob',
    pattern: '*.md',
  });
  expect(toolSummary(globCall).detail).toBe('*.md');
});

test('collapses a multi-line command and caps a long one', () => {
  const bashToolSummary = toolSummary(call('Bash', {
    kind: 'bash',
    command: 'pnpm check\n  && pnpm build',
  }));

  expect(bashToolSummary).toEqual({
    label: 'Bash',
    detail: 'pnpm check && pnpm build',
    tone: 'shell',
  });

  const bashCall = call('Bash', {
    kind: 'bash',
    command: 'x'.repeat(200),
  });
  const long = toolSummary(bashCall).detail;

  expect(long).toHaveLength(90);
  const endsWith = long.endsWith('…');
  expect(endsWith).toBe(true);
});

test('shows a query for a search and a host for a fetch', () => {
  const webSearchCall = call('WebSearch', {
    kind: 'web-search',
    query: 'css grid',
  });
  expect(toolSummary(webSearchCall).tone).toBe('web');

  const webFetchCall = call('WebFetch', {
    kind: 'web-fetch',
    url: 'https://example.com/docs/a',
  });
  expect(toolSummary(webFetchCall).detail).toBe('example.com');

  const secondCall = call('WebFetch', {
    kind: 'web-fetch',
    url: 'not a url',
  });
  expect(toolSummary(secondCall).detail).toBe('not a url');
});

test('names the task of a subagent before its type, and falls back to neither', () => {
  const taskCall = call('Task', {
    kind: 'task',
    agentType: 'scout',
    description: 'explore',
  });
  expect(toolSummary(taskCall).detail).toBe('explore · scout');

  const secondCall = call('Task', {
    kind: 'task',
    description: 'explore',
  });
  expect(toolSummary(secondCall).detail).toBe('explore');

  const thirdCall = call('Task', { kind: 'task' });
  expect(toolSummary(thirdCall).detail).toBe('');
});

test('details a skill by the name it ran under', () => {
  const skillCall = call('Skill', {
    kind: 'skill',
    skill: 'code-review',
  });
  expect(toolSummary(skillCall).detail).toBe('code-review');

  const secondCall = call('Skill', { kind: 'skill' });
  expect(toolSummary(secondCall).detail).toBe('');
});

test('counts todos and leaves a generic tool undetailed', () => {
  const todoWriteCall = call('TodoWrite', {
    kind: 'todo-write',
    todos: [{
      content: 'ship',
      status: 'pending',
    }],
  });
  expect(toolSummary(todoWriteCall).detail).toBe('×1');

  const notebookEditToolSummary = toolSummary(call('NotebookEdit', {
    kind: 'generic',
    title: 'NotebookEdit',
    rows: [],
  }));

  expect(notebookEditToolSummary).toEqual({
    label: 'NotebookEdit',
    detail: '',
    tone: 'plain',
  });
});
