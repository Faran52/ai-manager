import { expect, test } from 'vitest';

import {
  ASSISTANT_BASE_PX,
  DATE_ROW_PX,
  FOLDED_BLOCK_PX,
  PROSE_CHARS_PER_LINE,
  PROSE_LINE_PX,
  SUMMARY_ROW_PX,
  SYSTEM_ROW_PX,
  USER_ROW_PX,
} from '../constants';

import { estimateRow } from './rowEstimateUtils';

import type { HistoryEntry } from '@services/history/historyService';
import type { TimelineRow } from './timelineUtils';

const rowOf = (entry: HistoryEntry): TimelineRow => {
  const timelineRow: TimelineRow = {
    kind: 'entry',
    entry,
    key: 'k',
    dimmed: false,
    continues: false,
    timestamps: [],
  };
  return timelineRow;
};

const userRow = (text: string): TimelineRow => {
  return rowOf({
    kind: 'user',
    uuid: 'u',
    timestamp: 't',
    sidechain: false,
    meta: false,
    text,
    outcomes: [],
  });
};

test('estimates each row kind by its own height', () => {
  const row = estimateRow({
    kind: 'date',
    key: 'd',
    timestampMs: 0,
  });
  expect(row).toBe(DATE_ROW_PX);

  const qRow = estimateRow(userRow('q'));
  expect(qRow).toBe(USER_ROW_PX + PROSE_LINE_PX);

  const systemRow = estimateRow(rowOf({
    kind: 'system',
    uuid: 's',
    timestamp: 't',
    sidechain: false,
    text: 'hook',
  }));
  expect(systemRow).toBe(SYSTEM_ROW_PX);

  const summaryRow = estimateRow(rowOf({
    kind: 'summary',
    text: 'recap',
  }));
  expect(summaryRow).toBe(SUMMARY_ROW_PX);
});

test('estimates prose by the lines it wraps to, not the block it sits in', () => {
  const oneLine = estimateRow(userRow('q'));
  const threeHardLines = estimateRow(userRow('a\nb\nc'));
  const repeat = 'x'.repeat(PROSE_CHARS_PER_LINE * 3);
  const oneLongLine = estimateRow(userRow(repeat));

  expect(threeHardLines).toBe(USER_ROW_PX + 3 * PROSE_LINE_PX);
  // A line too long for the width costs the same as the breaks it would need.
  expect(oneLongLine).toBe(threeHardLines);
  expect(oneLine).toBeLessThan(threeHardLines);
});

test('estimates an assistant turn by its blocks, text by length and a run of calls as one line', () => {
  const row = estimateRow(rowOf({
    kind: 'assistant',
    uuid: 'a',
    timestamp: 't',
    sidechain: false,
    blocks: [
      {
        blockType: 'text',
        text: 'a\nb',
      },
      {
        blockType: 'thinking',
        thinking: 'long\nand\nfolded',
      },
      {
        blockType: 'tool-use',
        call: {
          id: 'c',
          name: 'Bash',
          input: {
            kind: 'bash',
            command: 'ls',
          },
        },
      },
      {
        blockType: 'tool-use',
        call: {
          id: 'd',
          name: 'Bash',
          input: {
            kind: 'bash',
            command: 'pwd',
          },
        },
      },
    ],
  }));
  expect(row).toBe(ASSISTANT_BASE_PX + 2 * PROSE_LINE_PX + 2 * FOLDED_BLOCK_PX);
});

test('gives a row that is no longer there a plausible height', () => {
  const missing = estimateRow(undefined);

  expect(missing).toBeGreaterThan(0);
});
