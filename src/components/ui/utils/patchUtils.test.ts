import {
  describe,
  expect,
  test,
} from 'vitest';

import { rowsOf } from './patchUtils';

import type { PatchHunk } from '@services/history/historyService';

const hunk = (lines: readonly string[]): PatchHunk => {
  const patchHunk: PatchHunk = {
    oldStart: 1,
    oldLines: lines.length,
    newStart: 1,
    newLines: lines.length,
    lines,
  };
  return patchHunk;
};

describe('rowsOf', () => {
  const EXPECTED_ROWS = [
    {
      kind: 'add',
      text: 'added',
    },
    {
      kind: 'remove',
      text: 'removed',
    },
    {
      kind: 'context',
      text: 'same',
    },
  ];

  test('classifies added, removed, and context lines by their marker', () => {
    const rows = rowsOf(hunk([
      '+added',
      '-removed',
      ' same',
    ]));
    expect(rows).toEqual(EXPECTED_ROWS);
  });

  test('treats an empty line as context', () => {
    const rows = rowsOf(hunk(['']));

    expect(rows).toEqual([{
      kind: 'context',
      text: '',
    }]);
  });
});
