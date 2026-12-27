import {
  describe,
  expect,
  test,
} from 'vitest';

import { diffLines, parseUnifiedDiff } from './diffUtils';

const linesOf = (before: string, after: string): readonly string[] => {
  return diffLines(before, after)[0]?.lines ?? [];
};

describe('diffLines', () => {
  test('reports nothing when the two versions are the same', () => {
    const oneTwoDiffLines = diffLines('one\ntwo', 'one\ntwo');
    expect(oneTwoDiffLines).toEqual([]);
  });

  test('shows a replaced line with the lines around it', () => {
    const lines = linesOf('a\nb\nc\nd\ne', 'a\nb\nC\nd\ne');

    expect(lines).toEqual([
      ' a',
      ' b',
      '-c',
      '+C',
      ' d',
      ' e',
    ]);
  });

  test('places the hunk where the change happened', () => {
    const [hunk] = diffLines('1\n2\n3\n4\n5\n6\n7\n8', '1\n2\n3\n4\nfive\n6\n7\n8');

    expect(hunk?.oldStart).toBe(2);
    expect(hunk?.newStart).toBe(2);
    expect(hunk?.oldLines).toBe(7);
    expect(hunk?.newLines).toBe(7);
  });

  test('reads an addition as an addition rather than a rewrite', () => {
    const lines = linesOf('a\nb\nc', 'a\nb\nnew\nc');

    expect(lines).toEqual([
      ' a',
      ' b',
      '+new',
      ' c',
    ]);
  });

  test('reads a deletion as a deletion', () => {
    const lines = linesOf('a\ngone\nb', 'a\nb');

    expect(lines).toEqual([
      ' a',
      '-gone',
      ' b',
    ]);
  });

  test('handles a file that had nothing in it before', () => {
    const lines = linesOf('', 'first\nsecond');

    expect(lines).toEqual([
      '-',
      '+first',
      '+second',
    ]);
  });

  test('reads an insertion before a matching line as an insertion', () => {
    const lines = linesOf('x\ny', 'a\nx\nb\ny');

    expect(lines).toEqual([
      '+a',
      ' x',
      '+b',
      ' y',
    ]);
  });

  test('keeps both sides in order when neither is a subsequence of the other', () => {
    const lines = linesOf('a\nb\nc', 'c\nb\na');

    expect(lines).toEqual([
      '-a',
      '-b',
      ' c',
      '+b',
      '+a',
    ]);
  });

  test('reports the whole region as replaced once comparing it line by line would be too slow', () => {
    const before = Array.from({ length: 1_100 }, (_unused, index) => {
      return `old-${String(index)}`;
    }).join('\n');
    const after = Array.from({ length: 1_100 }, (_unused, index) => {
      return `new-${String(index)}`;
    }).join('\n');
    const lines = linesOf(before, after);

    expect(lines).toHaveLength(2_200);
    expect(lines[0]).toBe('-old-0');
    expect(lines[1_100]).toBe('+new-0');
  });
});

describe('parseUnifiedDiff', () => {
  test('reads back the hunks an agent recorded', () => {
    const path = [
      'Index: /repo/a.ts',
      '===================================================================',
      '--- /repo/a.ts',
      '+++ /repo/a.ts',
      '@@ -33,9 +33,9 @@',
      ' kept',
      '-gone',
      '+added',
      '@@ -100,2 +100,3 @@',
      '+one more',
    ].join('\n');
    const hunks = parseUnifiedDiff(path);

    expect(hunks).toHaveLength(2);

    expect(hunks[0]).toEqual({
      oldStart: 33,
      oldLines: 9,
      newStart: 33,
      newLines: 9,
      lines: [
        ' kept',
        '-gone',
        '+added',
      ],
    });

    expect(hunks[1]?.newStart).toBe(100);
  });

  test('treats a hunk without counts as covering a single line', () => {
    expect(parseUnifiedDiff('@@ -4 +4 @@\n-old\n+new')[0]).toEqual({
      oldStart: 4,
      oldLines: 1,
      newStart: 4,
      newLines: 1,
      lines: ['-old', '+new'],
    });
  });

  test('ignores a hunk that turned out to hold nothing', () => {
    const unifiedDiff = parseUnifiedDiff('@@ -1,0 +1,0 @@\nnot a diff line');
    expect(unifiedDiff).toEqual([]);
  });

  test('reports nothing for text that is not a diff', () => {
    const unifiedDiff = parseUnifiedDiff('just some output');
    expect(unifiedDiff).toEqual([]);
  });
});
