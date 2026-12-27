import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { PatchView } from './PatchView';

import type { PatchHunk } from '@services/history/historyService';

const hunk: PatchHunk = {
  oldStart: 3,
  oldLines: 2,
  newStart: 3,
  newLines: 4,
  lines: [
    ' const a',
    '-const b',
    '+const c',
  ],
};

describe('PatchView', () => {
  test('renders hunk headers and classified diff rows', () => {
    const hunks = [hunk];
    render(<PatchView hunks={hunks} />);

    const text = screen.getByText(/@@ -3,2 \+3,4 @@/);
    expect(text).toBeDefined();
    const diffKindAdd = document.querySelector('[data-diff-kind="add"]');
    expect(diffKindAdd).not.toBeNull();

    const rows = document.querySelectorAll('[data-diff-kind]');
    const kinds = [...rows]
      .map((row) => {
        return row.getAttribute('data-diff-kind');
      });

    expect(kinds).toEqual([
      'context',
      'remove',
      'add',
    ]);
  });

  test('prefixes every row with its diff marker', () => {
    const hunks = [{
      oldStart: 1,
      oldLines: 1,
      newStart: 1,
      newLines: 1,
      lines: ['-x', '+y'],
    }];

    render(
      <PatchView hunks={hunks} />,
    );

    const xText = screen.getByText('-x');
    expect(xText).toBeDefined();
    const yText = screen.getByText('+y');
    expect(yText).toBeDefined();
  });

  test('shows no file header when the hunks name no file', () => {
    const hunks = [hunk];
    render(<PatchView hunks={hunks} />);

    const patchFile = document.querySelector('[data-patch-file]');
    expect(patchFile).toBeNull();
  });

  test('heads each file once when a patch spans more than one', () => {
    const hunks = [
      {
        ...hunk,
        file: 'src/a.ts',
        lines: ['-a', '+A'],
      },
      {
        ...hunk,
        file: 'src/a.ts',
        lines: [' still a'],
      },
      {
        ...hunk,
        file: 'src/b.ts',
        lines: ['-b', '+B'],
      },
    ];

    render(
      <PatchView hunks={hunks} />,
    );

    const headers = [...document.querySelectorAll('[data-patch-file]')]
      .map((node) => {
        return node.textContent;
      });

    expect(headers).toEqual(['src/a.ts', 'src/b.ts']);
  });
});
