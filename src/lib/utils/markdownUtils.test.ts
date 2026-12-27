import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  hasMarkdownMarkup,
  isBoxArt,
  normalizeBoxDrawing,
  unwrapFileRefs,
} from './markdownUtils';

const lines = (...parts: readonly string[]): string => {
  return parts.join('\n');
};

describe('hasMarkdownMarkup', () => {
  test.each([
    {
      title: 'flags a heading',
      text: '# Report\n\nthe body follows',
      expected: true,
    },
    {
      title: 'flags a fenced code block',
      text: 'here you go\n```ts\nconst a = 1\n```',
      expected: true,
    },
    {
      title: 'flags a blockquote',
      text: '> quoted from somewhere else',
      expected: true,
    },
    {
      title: 'flags a thematic break',
      text: 'above the line\n\n---\n\nbelow the line',
      expected: true,
    },
    {
      title: 'flags a box-drawing table',
      text: '┌───┬───┐\n│ a │ b │\n└───┴───┘',
      expected: true,
    },
    {
      title: 'flags an attached-file envelope',
      text: '<path>/x/a.ts</path>\n<type>file</type>\n<content>\ncode\n</content>',
      expected: true,
    },
    {
      title: 'flags a list of two or more items',
      text: 'Findings\n- first issue\n- second issue',
      expected: true,
    },
    {
      title: 'keeps a single bullet line in a log as plain text',
      text: 'Building project\n- 1 warning suppressed\nBuild finished',
      expected: false,
    },
    {
      title: 'keeps prose with incidental punctuation as plain text',
      text: 'run cat a.md | grep foo, then x * 2 * y for the total',
      expected: false,
    },
    {
      title: 'treats an empty string as plain text',
      text: '',
      expected: false,
    },
  ])('$title', ({ text, expected }) => {
    const hasMarkup = hasMarkdownMarkup(text);

    expect(hasMarkup).toBe(expected);
  });
});

describe('normalizeBoxDrawing', () => {
  test('rewrites a two-column box-drawing table as a gfm table', () => {
    const table = lines(
      '┌──────┬──────┐',
      '│ Name │ Kind │',
      '├──────┼──────┤',
      '│ foo  │ bar  │',
      '└──────┴──────┘',
    );

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(table);

    expect(secondNormalizeBoxDrawing).toBe(lines(
      '',
      '| Name | Kind |',
      '| --- | --- |',
      '| foo | bar |',
      '',
    ));
  });

  test('joins a cell that wrapped across several lines of one row', () => {
    const table = lines(
      '┌────────┬───────────┐',
      '│ Piece  │ Role      │',
      '├────────┼───────────┤',
      '│ parser │ reads the │',
      '│        │ raw text  │',
      '└────────┴───────────┘',
    );

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(table);
    expect(secondNormalizeBoxDrawing).toContain('| parser | reads the raw text |');
  });

  test('ignores a block-element line sitting inside a table run', () => {
    const table = lines(
      '┌──────┬──────┐',
      '│ a    │ b    │',
      '████████████████',
      '│ c    │ d    │',
      '└──────┴──────┘',
    );

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(table);
    expect(secondNormalizeBoxDrawing).toContain('| a | b |');
  });

  test('reads a table drawn with only an outer border, one row per line', () => {
    const table = lines(
      '┌──────┬──────┐',
      '│ a    │ b    │',
      '│ c    │ d    │',
      '└──────┴──────┘',
    );

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(table);

    expect(secondNormalizeBoxDrawing).toBe(lines(
      '',
      '| a | b |',
      '| --- | --- |',
      '| c | d |',
      '',
    ));
  });

  test('keeps a box character inside a cell from splitting the column', () => {
    const table = lines(
      '┌────────────┬──────┐',
      '│ a ┌│─ b    │ c    │',
      '├────────────┼──────┤',
      '│ x          │ y    │',
      '└────────────┴──────┘',
    );

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(table);
    expect(secondNormalizeBoxDrawing).toContain('| a ┌│─ b | c |');
  });

  test('escapes a pipe that appears in cell text', () => {
    const table = lines(
      '┌─────────┬──────┐',
      '│ a || b  │ c    │',
      '├─────────┼──────┤',
      '│ d       │ e    │',
      '└─────────┴──────┘',
    );

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(table);
    expect(secondNormalizeBoxDrawing).toContain('| a \\|\\| b | c |');
  });

  test('fences a one-column box, which is not a table', () => {
    const box = lines('┌──┐', '│ a │', '└──┘');

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(`intro\n${box}\noutro`);
    expect(secondNormalizeBoxDrawing).toBe(`intro\n\`\`\`\n${box}\n\`\`\`\noutro`);
  });

  test('fences a single-row box rather than making a one-row table', () => {
    const box = lines('┌──────┬──────┐', '│ a    │ b    │', '└──────┴──────┘');

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(box);
    expect(secondNormalizeBoxDrawing).toContain('```');
  });

  test('fences file-tree output that trails off the end of the text', () => {
    const input = lines('src/', '├── lib/', '│   └── util.ts', '└── index.ts');
    const expected = lines('src/', '```', '├── lib/', '│   └── util.ts', '└── index.ts', '```');

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(input);
    expect(secondNormalizeBoxDrawing).toBe(expected);
  });

  test('fences bare pipe rows with no border to read a rule from', () => {
    const rows = lines('│ a │ b │', '│ c │ d │');

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(rows);
    expect(secondNormalizeBoxDrawing).toBe(lines('```', '│ a │ b │', '│ c │ d │', '```'));
  });

  test('leaves a single box-drawing line as prose', () => {
    const theSplitsNormalizeBoxDrawing = normalizeBoxDrawing('the │ splits the two columns');
    expect(theSplitsNormalizeBoxDrawing).toBe('the │ splits the two columns');
  });

  test('does not fence a table that already sits inside a code block', () => {
    const input = lines('```', '┌──┐', '└──┘', '```');

    const secondNormalizeBoxDrawing = normalizeBoxDrawing(input);
    expect(secondNormalizeBoxDrawing).toBe(input);
  });

  test('leaves text with no box-drawing untouched', () => {
    const headingPlainNormalizeBoxDrawing = normalizeBoxDrawing('# Heading\n\nplain prose\n');
    expect(headingPlainNormalizeBoxDrawing).toBe('# Heading\n\nplain prose\n');
  });
});

describe('unwrapFileRefs', () => {
  test('rewrites a markdown file to its path over its rendered body', () => {
    const ref = lines(
      '<path>/x/notes.md</path>',
      '<type>file</type>',
      '<content>',
      '1: # Title',
      '2: body',
      '</content>',
    );

    const secondUnwrapFileRefs = unwrapFileRefs(ref);
    expect(secondUnwrapFileRefs).toBe('`/x/notes.md`\n\n# Title\nbody');
  });

  test('fences a non-markdown file so its punctuation stays literal', () => {
    const ref = lines(
      '<path>/x/a.ts</path>',
      '<type>file</type>',
      '<content>',
      '1: const a = 1;',
      '</content>',
    );

    const secondUnwrapFileRefs = unwrapFileRefs(ref);
    expect(secondUnwrapFileRefs).toBe('`/x/a.ts`\n\n```\nconst a = 1;\n```');
  });

  test('leaves text with no envelope untouched', () => {
    const justAUnwrapFileRefs = unwrapFileRefs('just a sentence with <angle> brackets');
    expect(justAUnwrapFileRefs).toBe('just a sentence with <angle> brackets');
  });
});

describe('isBoxArt', () => {
  test('flags a box-drawing table', () => {
    const boxArt = isBoxArt('┌──┐\n│ a │\n└──┘');
    expect(boxArt).toBe(true);
  });

  test('flags file-tree output', () => {
    const boxArt = isBoxArt('src/\n└── index.ts');
    expect(boxArt).toBe(true);
  });

  test('does not flag plain code', () => {
    const boxArt = isBoxArt('const total = a - b;');
    expect(boxArt).toBe(false);
  });
});
