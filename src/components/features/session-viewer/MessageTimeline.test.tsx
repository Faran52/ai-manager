import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { MessageTimeline } from './MessageTimeline';

import type { HistoryEntry } from '@services/history/historyService';
import type { ComponentProps } from 'react';

const entries: HistoryEntry[] = [
  {
    kind: 'user',
    uuid: 'u1',
    timestamp: 't1',
    sidechain: false,
    meta: false,
    text: 'question',
    outcomes: [{
      toolUseId: 'tu1',
      status: 'error',
      images: [],
      text: undefined,
    }],
  },
  {
    kind: 'assistant',
    uuid: 'a1',
    timestamp: 't2',
    sidechain: false,
    model: 'm',
    blocks: [{
      blockType: 'text',
      text: 'answer',
    }],
  },
  {
    kind: 'assistant',
    uuid: 'a2',
    timestamp: 't3',
    sidechain: true,
    blocks: [{
      blockType: 'tool-use',
      call: {
        id: 'tu1',
        name: 'Bash',
        input: {
          kind: 'bash',
          command: 'ls',
        },
      },
    }],
  },
  {
    kind: 'summary',
    text: 'recap line',
  },
];

describe('MessageTimeline', () => {
  test('orders turns and dims sidechain content', () => {
    render(<MessageTimeline agent="claude" entries={entries} />);

    const questionText = screen.getByText('question');
    expect(questionText).toBeDefined();
    const answerText = screen.getByText('answer');
    expect(answerText).toBeDefined();
    const recapLineText = screen.getByText('recap line');
    expect(recapLineText).toBeDefined();

    const wrappers = document.querySelectorAll('[data-message-timeline] [data-index]');

    const dimmed = [...wrappers]
      .map((wrapper) => {
        return wrapper.hasAttribute('data-dimmed');
      });

    expect(dimmed).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });

  test('passes the profile through to an assistant turn', () => {
    const soloEntries: HistoryEntry[] = [{
      kind: 'assistant',
      uuid: 'solo',
      timestamp: 't1',
      sidechain: false,
      blocks: [{
        blockType: 'text',
        text: 'answer',
      }],
    }];

    render(
      <MessageTimeline
        agent="claude"
        profile="Personal"
        entries={soloEntries}
      />,
    );

    const claudeCodePersonalText = screen.getByText('Claude Code Personal');
    expect(claudeCodePersonalText).toBeDefined();
  });

  test('pairs tool results onto their calls inside the timeline', async () => {
    render(<MessageTimeline agent="claude" entries={entries} />);
    const button = screen.getAllByRole<HTMLButtonElement>('button').at(0);

    if (button != null) {
      await userEvent.click(button);
    }

    const errorText = screen.getByText('Error');
    expect(errorText).toBeDefined();
    const emptyUserTurn = document.querySelector('[data-empty-user-turn]');
    expect(emptyUserTurn).toBeNull();
  });

  test('renders named outcomes whose calls are missing', () => {
    const secondEntries: ComponentProps<typeof MessageTimeline>['entries'] = [
      {
        kind: 'user',
        uuid: 'orphan',
        timestamp: 't',
        sidechain: false,
        meta: true,
        text: '',
        outcomes: [{
          toolUseId: 'missing',
          status: 'error',
          text: 'unmatched result',
          images: [],
        }],
      },
    ];

    render(
      <MessageTimeline
        agent="claude"
        entries={secondEntries}
      />,
    );

    const unmatchedResultText = screen.getByText('unmatched result');
    expect(unmatchedResultText).toBeDefined();
  });
});

describe('MessageTimeline extra kinds', () => {
  test('renders system notices and plain users without outcomes', () => {
    const extended: HistoryEntry[] = [
      ...entries,
      {
        kind: 'system',
        uuid: 's9',
        timestamp: 't9',
        sidechain: false,
        level: undefined,
        subtype: undefined,
        text:
          'notice',
      },
      {
        kind: 'user',
        uuid: 'u2',
        timestamp: 't2b',
        sidechain: false,
        meta: false,
        text: 'plain',
        outcomes: [],
      },
    ];

    render(<MessageTimeline agent="claude" entries={extended} />);

    const noticeText = screen.getByText('notice');
    expect(noticeText).toBeDefined();
  });
});

describe('MessageTimeline navigation', () => {
  test('snaps to a navigated row for a reduced-motion reader', () => {
    vi.stubGlobal('matchMedia', () => {
      const value = {
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
      return value;
    });

    const scrollSpy = vi.spyOn(Element.prototype, 'scrollTo')
      .mockImplementation(() => {
        return undefined;
      });

    try {
      const navigation: ComponentProps<typeof MessageTimeline>['navigation'] = { index: 1 };

      render(
        <MessageTimeline
          agent="claude"
          entries={entries}
          navigation={navigation}
        />,
      );

      const questionText = screen.getByText('question');
      expect(questionText).toBeDefined();
    }
    finally {
      scrollSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});

describe('MessageTimeline search jump', () => {
  const dated: readonly HistoryEntry[] = [{
    kind: 'user',
    uuid: 'd1',
    timestamp: '2026-05-05T10:00:00Z',
    sidechain: false,
    meta: false,
    text: 'dated question',
    outcomes: [],
  }];

  test.each([
    ['2026-05-05T10:00:00.000Z', 1],
    ['2026-05-06T10:00:00.000Z', 0],
  ])('looks for the message written at %s', (highlightTimestamp, jumps) => {
    const scrollSpy = vi.spyOn(Element.prototype, 'scrollTo')
      .mockImplementation(() => {
        return undefined;
      });

    // The list also settles itself with a scroll as it opens, so only what comes on top counts.
    const view = render(<MessageTimeline agent="claude" entries={dated} />);
    scrollSpy.mockClear();

    view.rerender(
      <MessageTimeline
        agent="claude"
        entries={dated}
        highlightTimestamp={highlightTimestamp}
      />,
    );

    const scrolls = scrollSpy.mock.calls.length;
    scrollSpy.mockRestore();
    expect(scrolls).toBe(jumps);
  });
});

describe('MessageTimeline summary keys', () => {
  test('renders repeated summary texts without duplicate-key errors', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(vi.fn());

    try {
      const secondEntries: ComponentProps<typeof MessageTimeline>['entries'] = [
        {
          kind: 'user',
          uuid: 'u1',
          timestamp: 't1',
          sidechain: false,
          meta: false,
          text: 'hi',
          outcomes: [],
        },
        {
          kind: 'summary',
          text: 'Conversation compacted',
        },
        {
          kind: 'summary',
          text: 'Conversation compacted',
        },
      ];

      render(
        <MessageTimeline
          agent="claude"
          entries={secondEntries}
        />,
      );

      const conversationCompactedTexts = screen.getAllByText('Conversation compacted');
      expect(conversationCompactedTexts).toHaveLength(2);

      const kept = errorSpy.mock.calls
        .filter((call) => {
          return call
            .some((argument) => {
              return typeof argument === 'string' && argument.includes('same key');
            });
        });
      expect(kept).toEqual([]);
    }
    finally {
      errorSpy.mockRestore();
    }
  });
});
