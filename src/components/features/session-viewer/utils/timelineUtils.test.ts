import {
  describe,
  expect,
  test,
} from 'vitest';

import { defaultMessageFilters } from './messageFilterUtils';
import {
  buildTimelineModel,
  dayAtRow,
  placeRows,
  rowIndexForTimestamp,
  rowKeyAt,
  type TimelineRow,
} from './timelineUtils';

import type { HistoryEntry } from '@services/history/historyService';

const userTurn = (uuid: string, timestamp: string, sidechain = false): HistoryEntry => {
  const historyEntry: HistoryEntry = {
    kind: 'user',
    uuid,
    timestamp,
    sidechain,
    meta: false,
    text: `text ${uuid}`,
    outcomes: [],
  };
  return historyEntry;
};

const entries: HistoryEntry[] = [
  userTurn('u1', 't1'),
  {
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't2',
    sidechain: true,
    model: 'm',
    blocks: [{
      blockType: 'text',
      text: 'answer',
    }],
  },
  {
    kind: 'summary',
    text: 'recap',
  },
];

const kindsOf = (rows: readonly TimelineRow[]): readonly string[] => {
  return rows
    .map((row) => {
      return row.kind === 'date' ? 'date' : row.entry.kind;
    });
};

describe('buildTimelineModel', () => {
  test('keeps one row per visible entry, in order', () => {
    const model = buildTimelineModel(entries, defaultMessageFilters());

    const kinds = kindsOf(model.rows);

    expect(kinds).toEqual([
      'user',
      'assistant',
      'summary',
    ]);
  });

  test('marks sidechain turns dimmed and leaves summaries undimmed', () => {
    const model = buildTimelineModel(entries, defaultMessageFilters());

    const mapped = model.rows
      .map((row) => {
        return row.kind === 'entry' && row.dimmed;
      });

    expect(mapped).toEqual([
      false,
      true,
      false,
    ]);
  });

  test('gives duplicate entries distinct keys', () => {
    const model = buildTimelineModel([userTurn('same', 't1'), userTurn('same', 't1')], defaultMessageFilters());
    const [first, second] = model.rows;

    expect(first?.key).not.toBe(second?.key);
  });

  test('drops filtered entries rather than leaving a gap', () => {
    const filters = defaultMessageFilters();
    const model = buildTimelineModel(entries, {
      ...filters,
      roles: {
        ...filters.roles,
        human: false,
      },
    });

    const kinds = kindsOf(model.rows);
    expect(kinds).not.toContain('user');
  });

  test('reports an outcome with no matching call as an orphan', () => {
    const withOrphan: HistoryEntry = {
      kind: 'user',
      uuid: 'u9',
      timestamp: 't9',
      sidechain: false,
      meta: false,
      text: 'q',
      outcomes: [{
        toolUseId: 'missing',
        status: 'ok',
        images: [],
        text: undefined,
      }],
    };
    const model = buildTimelineModel([withOrphan], defaultMessageFilters());

    const found = model.orphans.get('u9');
    expect(found).toHaveLength(1);
  });

  test('records no orphans for a turn that carries none', () => {
    const model = buildTimelineModel([userTurn('u1', 't1')], defaultMessageFilters());

    const present = model.orphans.has('u1');
    expect(present).toBe(false);
  });

  test('returns nothing for an empty feed', () => {
    const model = buildTimelineModel([], defaultMessageFilters());

    expect(model.rows).toEqual([]);
  });
});

describe('date separators', () => {
  test('opens each new day with one separator', () => {
    const model = buildTimelineModel(
      [
        userTurn('u1', '2026-06-01T10:00:00Z'),
        userTurn('u2', '2026-06-01T18:00:00Z'),
        userTurn('u3', '2026-06-02T09:00:00Z'),
      ],
      defaultMessageFilters(),
    );

    const kinds = kindsOf(model.rows);

    expect(kinds).toEqual([
      'date',
      'user',
      'user',
      'date',
      'user',
    ]);

    expect(model.rows[0]?.key).toBe('date-2026-06-01');
    expect(model.rows[3]?.key).toBe('date-2026-06-02');
  });

  test('lets a summary inherit the day already on screen', () => {
    const model = buildTimelineModel(
      [
        userTurn('u1', '2026-06-01T10:00:00Z'),
        {
          kind: 'summary',
          text: 'recap',
        },
        userTurn('u2', '2026-06-01T11:00:00Z'),
      ],
      defaultMessageFilters(),
    );

    const kinds = kindsOf(model.rows);

    expect(kinds).toEqual([
      'date',
      'user',
      'summary',
      'user',
    ]);
  });

  test('opens no day for a timestamp it cannot read', () => {
    const secondDefaultMessageFilters = defaultMessageFilters();
    const kinds = kindsOf(buildTimelineModel([userTurn('u1', 'whenever')], secondDefaultMessageFilters).rows);

    expect(kinds)
      .toEqual(['user']);
  });

  test('counts a day that a filter emptied out of the timeline', () => {
    const filters = defaultMessageFilters();
    const model = buildTimelineModel(
      [
        userTurn('u1', '2026-06-01T10:00:00Z'),
        userTurn('u2', '2026-06-02T10:00:00Z'),
      ],
      {
        ...filters,
        roles: {
          ...filters.roles,
          human: false,
        },
      },
    );

    expect(model.rows).toEqual([]);
  });
});

describe('dayAtRow', () => {
  test('reports the separator a row sits under', () => {
    const model = buildTimelineModel(
      [
        userTurn('u1', '2026-06-01T10:00:00Z'),
        userTurn('u2', '2026-06-02T09:00:00Z'),
      ],
      defaultMessageFilters(),
    );

    const secondDayAtRow = dayAtRow(model.rows, 1);
    expect(secondDayAtRow).toBe(Date.parse('2026-06-01T10:00:00Z'));
    const thirdDayAtRow = dayAtRow(model.rows, 3);
    expect(thirdDayAtRow).toBe(Date.parse('2026-06-02T09:00:00Z'));
  });

  test('clamps an index past the end and reports none above the first separator', () => {
    const model = buildTimelineModel([userTurn('u1', '2026-06-01T10:00:00Z')], defaultMessageFilters());

    const secondDayAtRow = dayAtRow(model.rows, 99);
    expect(secondDayAtRow).toBe(Date.parse('2026-06-01T10:00:00Z'));
    const secondDefaultMessageFilters = defaultMessageFilters();
    const u1DayAtRow = dayAtRow(buildTimelineModel([userTurn('u1', 'whenever')], secondDefaultMessageFilters).rows, 0);
    expect(u1DayAtRow).toBe(0);
  });
});

describe('rowIndexForTimestamp', () => {
  test('finds the row carrying the timestamp', () => {
    const model = buildTimelineModel(entries, defaultMessageFilters());

    const secondRowIndexForTimestamp = rowIndexForTimestamp(model.rows, 't2');
    expect(secondRowIndexForTimestamp).toBe(1);
  });

  test('reports no row when the timestamp is absent', () => {
    const model = buildTimelineModel(entries, defaultMessageFilters());

    const secondRowIndexForTimestamp = rowIndexForTimestamp(model.rows, 'nope');
    expect(secondRowIndexForTimestamp).toBe(-1);
  });

  test('reports no row when no timestamp was asked for', () => {
    const model = buildTimelineModel(entries, defaultMessageFilters());

    const secondRowIndexForTimestamp = rowIndexForTimestamp(model.rows, undefined);
    expect(secondRowIndexForTimestamp).toBe(-1);
  });

  test('never matches a summary, which carries no timestamp', () => {
    const model = buildTimelineModel([{
      kind: 'summary',
      text: 'recap',
    }], defaultMessageFilters());

    const secondRowIndexForTimestamp = rowIndexForTimestamp(model.rows, 't1');
    expect(secondRowIndexForTimestamp).toBe(-1);
  });

  test('counts the separators when locating a row', () => {
    const model = buildTimelineModel(
      [userTurn('u1', '2026-06-01T10:00:00Z'), userTurn('u2', '2026-06-02T09:00:00Z')],
      defaultMessageFilters(),
    );

    const secondRowIndexForTimestamp = rowIndexForTimestamp(model.rows, '2026-06-02T09:00:00Z');
    expect(secondRowIndexForTimestamp).toBe(3);
  });
});

describe('speaker runs', () => {
  const assistantTurn = (uuid: string, timestamp: string, model = 'opus'): HistoryEntry => {
    const historyEntry: HistoryEntry = {
      kind: 'assistant',
      uuid,
      timestamp,
      sidechain: false,
      model,
      blocks: [{
        blockType: 'text',
        text: uuid,
      }],
    };
    return historyEntry;
  };

  const continuations = (rows: readonly TimelineRow[]): readonly boolean[] => {
    return rows
      .flatMap((row) => {
        const pair = row.kind === 'entry' ? [row.continues] : [];
        return pair;
      });
  };

  test('introduces only the first of a run of turns from one speaker', () => {
    const model = buildTimelineModel(
      [
        userTurn('u1', '2026-06-01T10:00:00Z'),
        assistantTurn('a1', '2026-06-01T10:00:10Z'),
        assistantTurn('a2', '2026-06-01T10:00:20Z'),
        assistantTurn('a3', '2026-06-01T10:00:30Z'),
        userTurn('u2', '2026-06-01T10:01:00Z'),
      ],
      defaultMessageFilters(),
    );

    const secondContinuations = continuations(model.rows);

    expect(secondContinuations).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });

  test('reintroduces the speaker when the model changes', () => {
    const model = buildTimelineModel(
      [
        assistantTurn('a1', '2026-06-01T10:00:00Z', 'opus'),
        assistantTurn('a2', '2026-06-01T10:00:10Z', 'haiku'),
      ],
      defaultMessageFilters(),
    );

    const secondContinuations = continuations(model.rows);
    expect(secondContinuations).toEqual([false, false]);
  });

  test('reintroduces the speaker after a day separator', () => {
    const model = buildTimelineModel(
      [
        assistantTurn('a1', '2026-06-01T23:59:00Z'),
        assistantTurn('a2', '2026-06-02T00:01:00Z'),
      ],
      defaultMessageFilters(),
    );

    const secondContinuations = continuations(model.rows);
    expect(secondContinuations).toEqual([false, false]);
  });

  test('treats a summary between turns as a break in the run', () => {
    const model = buildTimelineModel(
      [
        assistantTurn('a1', '2026-06-01T10:00:00Z'),
        {
          kind: 'summary',
          text: 'recap',
        },
        assistantTurn('a2', '2026-06-01T10:00:10Z'),
      ],
      defaultMessageFilters(),
    );

    const secondContinuations = continuations(model.rows);

    expect(secondContinuations).toEqual([
      false,
      false,
      false,
    ]);
  });
});

describe('runs of tool calls', () => {
  const callTurn = (uuid: string, timestamp: string, text?: string): HistoryEntry => {
    const historyEntry: HistoryEntry = {
      kind: 'assistant',
      uuid,
      timestamp,
      sidechain: false,
      model: 'opus',
      blocks: [
        ...text == null
          ? []
          : [{
              blockType: 'text' as const,
              text,
            }],
        {
          blockType: 'tool-use',
          call: {
            id: uuid,
            name: 'Bash',
            input: {
              kind: 'bash',
              command: uuid,
            },
          },
        },
      ],
    };
    return historyEntry;
  };

  test('share one row, which a jump to any of them finds', () => {
    const model = buildTimelineModel(
      [
        callTurn('a', 't1', 'first'),
        callTurn('b', 't2'),
        callTurn('c', 't3'),
      ],
      defaultMessageFilters(),
    );

    expect(model.rows).toHaveLength(1);
    const secondRowIndexForTimestamp = rowIndexForTimestamp(model.rows, 't3');
    expect(secondRowIndexForTimestamp).toBe(0);
  });

  test('end where the agent speaks again', () => {
    const model = buildTimelineModel(
      [
        callTurn('a', 't1'),
        callTurn('b', 't2', 'next'),
        userTurn('u', 't3'),
        callTurn('c', 't4'),
      ],
      defaultMessageFilters(),
    );

    const kinds = kindsOf(model.rows);

    expect(kinds).toEqual([
      'assistant',
      'assistant',
      'user',
      'assistant',
    ]);
  });
});

describe('placeRows', () => {
  const filters = defaultMessageFilters();
  const { rows } = buildTimelineModel([userTurn('a', '2026-01-01T00:00:00Z')], filters);
  const first = { index: 0 };
  const beyond = { index: rows.length };

  test('pairs each drawn item with its row and neighbours', () => {
    const placed = placeRows(rows, [first]);

    expect(placed).toEqual([{
      item: first,
      row: rows[0],
      previous: undefined,
      next: rows[1],
    }]);
  });

  test('drops an item past the end of a list a filter has shortened', () => {
    const placed = placeRows(rows, [beyond]);
    const beyondKey = rowKeyAt(rows, beyond.index);

    expect(placed).toEqual([]);
    expect(beyondKey).toBe(beyond.index);
  });
});
