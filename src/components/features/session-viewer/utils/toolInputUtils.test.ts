import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  changeOf,
  inputRows,
  type RowedInput,
} from './toolInputUtils';

const rowsOf = (input: RowedInput): readonly string[] => {
  return inputRows(input)
    .map((row) => {
      return `${row.label}: ${row.value}`;
    });
};

describe('inputRows', () => {
  test('flattens a file read to its path', () => {
    const rows = rowsOf({
      kind: 'file-read',
      path: '/a.md',
    });
    expect(rows).toEqual(['read: /a.md']);
  });

  test('pairs the search tool with its pattern and optional scope', () => {
    const rows = rowsOf({
      kind: 'search-files',
      tool: 'grep',
      pattern: 'foo',
    });

    expect(rows).toEqual([
      'grep: foo',
    ]);

    const searchFilesRows = rowsOf({
      kind: 'search-files',
      tool: 'glob',
      pattern: '*.ts',
      searchPath: '/src',
    });
    expect(searchFilesRows).toEqual(['glob: *.ts', 'in: /src']);
  });

  test('reduces web calls to query and url', () => {
    const rows = rowsOf({
      kind: 'web-search',
      query: 'astro',
    });
    expect(rows).toEqual(['query: astro']);

    const webFetchRows = rowsOf({
      kind: 'web-fetch',
      url: 'https://x.y',
    });
    expect(webFetchRows).toEqual(['url: https://x.y']);
  });

  test('omits absent task fields and truncates long prompts', () => {
    const minimal = rowsOf({ kind: 'task' });

    expect(minimal).toEqual([]);

    const full = inputRows({
      kind: 'task',
      agentType: 'explore',
      description: 'look around',
      prompt: 'p'.repeat(400),
    });

    const mapped = full
      .map((row) => {
        return row.label;
      });

    expect(mapped).toEqual([
      'agent',
      'task',
      'prompt',
    ]);

    expect(full[2]?.value).toHaveLength(300);
  });

  test('rows a skill by its name and the prompt it was handed', () => {
    const rows = rowsOf({
      kind: 'skill',
      skill: 'code-review',
      prompt: 'look at the diff',
    });
    expect(rows).toEqual(['skill: code-review', 'prompt: look at the diff']);

    const skillRows = rowsOf({ kind: 'skill' });
    expect(skillRows).toEqual([]);
  });

  test('passes generic rows through', () => {
    const rows = rowsOf({
      kind: 'generic',
      title: 'Tool',
      rows: [{
        label: 'mode',
        value: 'fast',
      }],
    });
    expect(rows).toEqual(['mode: fast']);
  });
});

describe('changeOf', () => {
  test('reads a written file as additions, an edit as a replacement, and a batch as every edit', () => {
    const flattened = changeOf({
      kind: 'file-write',
      path: '/repo/new.ts',
      content: 'first',
    })
      .flatMap((hunk) => {
        return hunk.lines;
      });
    expect(flattened).toContain('+first');

    const secondFlattened = changeOf({
      kind: 'file-edit',
      path: '/repo/a.ts',
      oldString: 'a',
      newString: 'b',
      replaceAll: false,
    })
      .flatMap((hunk) => {
        return hunk.lines;
      });
    expect(secondFlattened).toEqual(['-a', '+b']);

    const change = changeOf({
      kind: 'multi-edit',
      path: '/repo/a.ts',
      edits: [{
        oldString: 'a',
        newString: 'b',
        replaceAll: false,
      }, {
        oldString: 'c',
        newString: 'd',
        replaceAll: false,
      }],
    });
    expect(change).toHaveLength(2);
  });
});
