import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import {
  fixtureContext,
  fixtureRow,
  fixtureSelection,
} from '@mocks/sessionRowFixtures';

import { SessionList, type SessionListProps } from './SessionList';

import type { ComponentProps } from 'react';
import type { SessionRow } from '../utils/sessionThreadUtils';

const base: Omit<SessionListProps, 'groups'> = {
  collapsedGroups: [],
  onToggleGroup: () => {
    return undefined;
  },
  context: fixtureContext(),
  collapse: { duration: 0 },
  status: 'ready',
  scoped: true,
  total: 1,
  visible: 1,
  filtering: false,
};

const plain = (id: string): readonly SessionRow[] => {
  const rows = [fixtureRow(id)];

  return rows;
};

const shutThread = (id: string): readonly SessionRow[] => {
  const rows = [fixtureRow(id, { partCount: 2 })];

  return rows;
};

// Its head, and the one part under it, named after it.
const openThread = (id: string): readonly SessionRow[] => {
  const head = fixtureRow(id, {
    partCount: 2,
    threadKey: 'open',
  });
  const part = fixtureRow(`${id}-part`, {
    threadKey: 'open',
    continuation: true,
  });

  const rows = [head, part];

  return rows;
};

const edgesOf = (element: Element | null | undefined): string => {
  const above = element?.hasAttribute('data-joins-above') === true ? 'above' : '';
  const below = element?.hasAttribute('data-joins-below') === true ? 'below' : '';

  return `${above} ${below}`.trim();
};

const picking = (ids: readonly string[]): SessionListProps['context'] => {
  const selection = fixtureSelection({
    active: true,
    stateOf: (sessions) => {
      return sessions
        .some((session) => {
          return ids.includes(session.id);
        });
    },
  });

  const context = fixtureContext({
    expandedThreads: ['open'],
    selection,
  });
  return context;
};

const rowEdges = (): readonly string[] => {
  return screen
    .getAllByRole('button', { name: /^Session / })
    .map((button) => {
      const row = button.closest('li');

      return edgesOf(row);
    });
};

describe('SessionList picked neighbours', () => {
  test.each([
    [
      'two plain rows',
      [plain('a'), plain('b')],
      ['a', 'b'],
      ['below', 'above'],
    ],
    [
      'three plain rows',
      [
        plain('a'),
        plain('b'),
        plain('c'),
      ],
      [
        'a',
        'b',
        'c',
      ],
      [
        'below',
        'above below',
        'above',
      ],
    ],
    [
      'two shut threads',
      [shutThread('a'), shutThread('b')],
      ['a', 'b'],
      ['below', 'above'],
    ],
    [
      'a shut thread and a plain row',
      [shutThread('a'), plain('b')],
      ['a', 'b'],
      ['below', 'above'],
    ],
    [
      'a plain row and a shut thread',
      [plain('a'), shutThread('b')],
      ['a', 'b'],
      ['below', 'above'],
    ],
    [
      'a plain row and an open thread',
      [plain('a'), openThread('b')],
      ['a', 'b'],
      [
        'below',
        'above',
        '',
      ],
    ],
    [
      'an open thread and a plain row',
      [openThread('a'), plain('b')],
      ['a-part', 'b'],
      [
        '',
        'below',
        'above',
      ],
    ],
    [
      'a shut thread and an open one',
      [shutThread('a'), openThread('b')],
      [
        'a',
        'b',
        'b-part',
      ],
      [
        'below',
        'above below',
        'above',
      ],
    ],
    [
      'two open threads',
      [openThread('a'), openThread('b')],
      [
        'a',
        'a-part',
        'b',
        'b-part',
      ],
      [
        'below',
        'above below',
        'above below',
        'above',
      ],
    ],
    [
      'rows with an unpicked one between',
      [
        plain('a'),
        plain('b'),
        plain('c'),
      ],
      ['a', 'c'],
      [
        '',
        '',
        '',
      ],
    ],
    [
      'a head without the part under it',
      [openThread('a'), plain('b')],
      ['a', 'b'],
      [
        '',
        '',
        '',
      ],
    ],
  ] as const)('joins %s', (_, runs, picked, expected) => {
    const rows = runs.flat();
    const groups = [{
      bucket: 'today' as const,
      rows,
      count: rows.length,
    }];

    render(
      <SessionList
        {...base}
        groups={groups}
        context={picking(picked)}
      />,
    );

    const edges = rowEdges();
    expect(edges).toEqual(expected);
  });

  test('joins nothing across the heading of the next date group', () => {
    const groups = [
      {
        bucket: 'today' as const,
        rows: [...plain('a'), ...shutThread('b')],
        count: 2,
      },
      {
        bucket: 'week' as const,
        rows: [...shutThread('c'), ...plain('d')],
        count: 2,
      },
    ];

    render(
      <SessionList
        {...base}
        groups={groups}
        context={picking([
          'a',
          'b',
          'c',
          'd',
        ])}
      />,
    );

    const edges = rowEdges();

    expect(edges).toEqual([
      'below',
      'above',
      'below',
      'above',
    ]);
  });

  test('carries the joins of an open thread to its frame, and to the line above its parts', () => {
    const rows = [
      ...plain('a'),
      ...openThread('b'),
      ...plain('c'),
    ];
    const groups = [{
      bucket: 'today' as const,
      rows,
      count: rows.length,
    }];
    const { rerender } = render(
      <SessionList
        {...base}
        groups={groups}
        context={picking([
          'a',
          'b',
          'b-part',
          'c',
        ])}
      />,
    );

    const part = screen.getByRole('button', { name: 'Session b-part' });
    const line = part
      .closest('ul')
      ?.closest('li');
    const frame = part.closest('[data-open-thread]');

    const joined = [edgesOf(frame), edgesOf(line)];
    expect(joined).toEqual(['above below', 'above']);
    const whole = frame?.hasAttribute('data-whole-thread-picked');
    expect(whole).toBe(true);

    rerender(
      <SessionList
        {...base}
        groups={groups}
        context={picking(['a', 'b-part'])}
      />,
    );

    const apart = [edgesOf(frame), edgesOf(line)];
    expect(apart).toEqual(['', '']);
    const stillWhole = frame?.hasAttribute('data-whole-thread-picked');
    expect(stillWhole).toBe(false);
  });
});

describe('SessionList', () => {
  test('lists rows under their recency heading and lets the heading fold them away', async () => {
    const onToggleGroup = vi.fn();
    const groups = [{
      bucket: 'today' as const,
      rows: [fixtureRow('a'), fixtureRow('b', { partCount: 2 })],
      count: 2,
    }];
    const { rerender } = render(
      <SessionList
        {...base}
        groups={groups}
        onToggleGroup={onToggleGroup}
      />,
    );

    const sessionAText = screen.getByText('Session a');
    expect(sessionAText).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: /Today/ }));
    expect(onToggleGroup).toHaveBeenCalledWith('today');

    const collapsedGroups: ComponentProps<typeof SessionList>['collapsedGroups'] = ['today'];

    rerender(
      <SessionList
        {...base}
        groups={groups}
        collapsedGroups={collapsedGroups}
      />,
    );

    await waitFor(() => {
      const secondSessionAText = screen.queryByText('Session a');
      expect(secondSessionAText).toBeNull();
    });
  });

  test('explains an empty list by what is missing', () => {
    const { rerender } = render(
      <SessionList
        {...base}
        groups={[]}
        status="loading"
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toBeDefined();

    rerender(
      <SessionList
        {...base}
        groups={[]}
        scoped={false}
      />,
    );

    const selectAProjectText = screen.getByText('Select a project');
    expect(selectAProjectText).toBeDefined();

    rerender(
      <SessionList
        {...base}
        groups={[]}
        total={0}
        visible={0}
      />,
    );

    const noSessionsYetText = screen.getByText('No chats yet');
    expect(noSessionsYetText).toBeDefined();

    rerender(
      <SessionList
        {...base}
        groups={[]}
        total={0}
        visible={0}
        filtering
      />,
    );

    const noSessionsMatchText = screen.getByText('No chats match');
    expect(noSessionsMatchText).toBeDefined();
  });
});
