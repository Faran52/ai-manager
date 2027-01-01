import { ToastProvider } from '@burni-ui/react';
import {
  fireEvent,
  render as rtlRender,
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

import { fixtureSession } from '@mocks/sessionRowFixtures';

import { useSessionFilters } from '../hooks/useSessionFilters';
import { useSessionSelection } from '../hooks/useSessionSelection';

import { SessionsColumn, type SessionsColumnProps } from './SessionsColumn';

import type { SessionSummary } from '@services/history/historyService';
import type { FC } from 'react';

interface HarnessSessions {
  readonly sessions?: readonly SessionSummary[];
}

type HarnessProps = Partial<Omit<SessionsColumnProps, 'filters' | 'selection'>> & HarnessSessions;

const noop = (): void => {
  return undefined;
};

// Local noon, not a UTC midnight: recency groups are cut on local days, so a
// fixture a second before midnight UTC is Today here and Yesterday on a runner.
const NOW = new Date(2026, 0, 3, 12).getTime();

const NO_SESSIONS: readonly SessionSummary[] = [];

const COLUMN: SessionsColumnProps['column'] = {
  open: true,
  width: 320,
  maxWidth: 520,
  onOpen: noop,
  onClose: noop,
  onResize: noop,
};

const Harness: FC<HarnessProps> = ({
  sessions = NO_SESSIONS,
  ...overrides
}) => {
  const filters = useSessionFilters(sessions, NOW);
  const selection = useSessionSelection(filters.visibleSessions, null);

  return (
    <SessionsColumn
      column={COLUMN}
      sessions={sessions}
      sessionsStatus="ready"
      scoped
      scopeName="webapp"
      filters={filters}
      selection={selection}
      selectedFilePath={null}
      projectNames={null}
      nowMs={NOW}
      onSelectSession={noop}
      onOpenMenu={noop}
      onDeleteSessions={noop}
      {...overrides}
    />
  );
};

const render = (props: HarnessProps): void => {
  rtlRender(<ToastProvider><Harness {...props} /></ToastProvider>);
};

describe('SessionsColumn', () => {
  test('lists the sessions, filters them and opens one', async () => {
    const onSelectSession = vi.fn();
    const sessions = [fixtureSession('a', { title: 'Deploy' }), fixtureSession('b', { title: 'Tests' })];

    render({
      sessions,
      onSelectSession,
    });

    await userEvent.type(screen.getByLabelText('Filter chats'), 'dep');
    const testsText = screen.queryByText('Tests');
    expect(testsText).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Deploy' }));

    expect(onSelectSession).toHaveBeenCalledWith(sessions[0]);
  });

  test('enters selection mode, ticks rows and hands the picked ones to delete', async () => {
    const onDeleteSessions = vi.fn();
    const sessions = [fixtureSession('a'), fixtureSession('b')];

    render({
      sessions,
      onDeleteSessions,
    });

    await userEvent.click(screen.getByRole('button', { name: 'Select chats' }));
    await userEvent.click(screen.getByRole('button', { name: 'Session a' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }));

    expect(onDeleteSessions).toHaveBeenCalledWith([sessions[0]]);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    const selectSessionsButton = screen.getByRole('button', { name: 'Select chats' });
    expect(selectSessionsButton).toBeDefined();
  });

  test('opens a thread to its parts and folds a recency group away', async () => {
    const sessions = [
      fixtureSession('a', {
        title: 'Thread',
        rootUuid: 'root-1',
        lastTimestampMs: NOW - 1000,
        messageCount: 5,
      }),
      fixtureSession('b', {
        title: 'Thread',
        rootUuid: 'root-1',
        lastTimestampMs: Date.UTC(2026, 0, 1),
        messageCount: 2,
      }),
    ];

    render({ sessions });

    const threadTexts = screen.getAllByText('Thread');
    expect(threadTexts).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: '2 parts' }));
    const threadThreadTexts = screen.getAllByText('Thread');
    expect(threadThreadTexts).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: /^Today/ }));
    const threadText = screen.queryByText('Thread');
    expect(threadText).toBeNull();
  });

  test('a shut thread is picked whole, an open one part by part, and Shift takes the rows between', async () => {
    const onDeleteSessions = vi.fn();

    const at = (id: string, hours: number, rootUuid = id): SessionSummary => {
      return fixtureSession(id, {
        rootUuid,
        lastTimestampMs: NOW - (hours * 1000),
        messageCount: 10 - hours,
      });
    };

    const sessions = [
      at('a', 1),
      at('b', 2, 'root'),
      at('b2', 3, 'root'),
      at('c', 4),
    ];
    const [
      first,
      head,
      part,
      last,
    ] = sessions;

    render({
      sessions,
      onDeleteSessions,
    });

    const boxes = screen.queryAllByRole('checkbox');
    expect(boxes).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Select chats' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Session b' }));
    const oneChat = screen.getByText('1 selected');
    expect(oneChat).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }));
    expect(onDeleteSessions).toHaveBeenLastCalledWith([head, part]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all chats' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete 3' }));

    expect(onDeleteSessions).toHaveBeenLastCalledWith([
      first,
      head,
      part,
      last,
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.click(screen.getByRole('button', { name: 'Session a' }), { metaKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'Session b' }), { shiftKey: true });
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }));

    expect(onDeleteSessions).toHaveBeenLastCalledWith([
      first,
      head,
      part,
    ]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Today' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Today' }));

    await waitFor(() => {
      const gone = screen.queryByRole('button', { name: /^Delete/ });
      expect(gone).toBeNull();
    });

    await userEvent.click(screen.getByRole('button', { name: '2 parts' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Session b2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }));
    expect(onDeleteSessions).toHaveBeenLastCalledWith([part]);
  });

  test('folded, its strip carries every row and unfolds on request', async () => {
    const onOpen = vi.fn();

    render({
      sessions: [fixtureSession('a', { title: 'Deploy' })],
      column: {
        ...COLUMN,
        open: false,
        onOpen,
      },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Show chats' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    const deployButton = screen.getByRole('button', { name: 'Deploy' });
    expect(deployButton).toBeDefined();
  });
});
