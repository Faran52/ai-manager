import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { defaultMessageFilters } from '../utils/messageFilterUtils';

import { TimelineRowBody } from './TimelineRowBody';

import type { HistoryEntry } from '@services/history/historyService';
import type { ComponentProps, FC } from 'react';
import type { TimelineRow } from '../utils/timelineUtils';

interface RowProps {
  readonly row: TimelineRow;
}

const Row: FC<RowProps> = ({ row }) => {
  return (
    <TimelineRowBody
      row={row}
      pairs={new Map()}
      orphans={new Map()}
      filters={defaultMessageFilters()}
      nowMs={Date.UTC(2026, 4, 5)}
      agent="claude"
      profile={undefined}
    />
  );
};

const entryRow = (entry: HistoryEntry): TimelineRow => {
  const timelineRow: TimelineRow = {
    kind: 'entry',
    entry,
    key: entry.kind,
    dimmed: false,
    continues: false,
    timestamps: [],
  };
  return timelineRow;
};

test('draws each row kind as its own turn or divider', () => {
  const { rerender } = render(
    <Row row={entryRow({
      kind: 'user',
      uuid: 'u',
      timestamp: '2026-05-05T10:00:00Z',
      sidechain: false,
      meta: false,
      text: 'the question',
      outcomes: [],
    })}
    />,
  );

  const theQuestionText = screen.getByText('the question');
  expect(theQuestionText).toBeDefined();

  rerender(
    <Row row={entryRow({
      kind: 'assistant',
      uuid: 'a',
      timestamp: '2026-05-05T10:01:00Z',
      sidechain: false,
      blocks: [{
        blockType: 'text',
        text: 'the answer',
      }],
    })}
    />,
  );

  const theAnswerText = screen.getByText('the answer');
  expect(theAnswerText).toBeDefined();

  rerender(
    <Row row={entryRow({
      kind: 'system',
      uuid: 's',
      timestamp: '2026-05-05T10:02:00Z',
      sidechain: false,
      text: 'hook ran',
    })}
    />,
  );

  const hookRanText = screen.getByText('hook ran');
  expect(hookRanText).toBeDefined();

  rerender(
    <Row row={entryRow({
      kind: 'summary',
      text: 'the recap',
    })}
    />,
  );

  const theRecapText = screen.getByText('the recap');
  expect(theRecapText).toBeDefined();

  const row: ComponentProps<typeof Row>['row'] = {
    kind: 'date',
    key: 'd',
    timestampMs: Date.UTC(2026, 4, 5),
  };

  rerender(
    <Row row={row} />,
  );

  const secondTheRecapText = screen.queryByText('the recap');
  expect(secondTheRecapText).toBeNull();
});
