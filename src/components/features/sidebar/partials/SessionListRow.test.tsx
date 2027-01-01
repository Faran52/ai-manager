import {
  fireEvent,
  render,
  screen,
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
  fixtureSession,
} from '@mocks/sessionRowFixtures';

import { SessionListRow } from './SessionListRow';

import type { SessionSummary } from '@services/history/historyService';
import type { ReactElement } from 'react';

describe('SessionListRow', () => {
  test('opens the session on a click and the menu on a right click', async () => {
    const onSelect = vi.fn();
    const onOpenMenu = vi.fn();
    const row = fixtureRow('a');

    render(
      <ul>
        <SessionListRow
          row={row}
          continuation={false}
          context={fixtureContext({
            onSelect,
            onOpenMenu,
            selectedFilePath: row.session.filePath,
          })}
        />
      </ul>,
    );

    const button = screen.getByRole('button', { name: /Session a/ });

    const attribute = button.getAttribute('aria-current');
    expect(attribute).toBe('true');
    await userEvent.click(button);
    fireEvent.contextMenu(button);

    expect(onSelect).toHaveBeenCalledWith(row.session);
    expect(onOpenMenu).toHaveBeenCalledTimes(1);
  });

  test('in selection mode a click ticks the row and the menu stays shut', async () => {
    const toggle = vi.fn();
    const onOpenMenu = vi.fn();
    const row = fixtureRow('a');
    const selection = fixtureSelection({
      active: true,
      stateOf: () => {
        return true;
      },
      toggle,
    });

    render(
      <ul>
        <SessionListRow
          row={row}
          continuation
          context={fixtureContext({
            selection,
            onOpenMenu,
          })}
        />
      </ul>,
    );

    const button = screen.getByRole('button', { name: 'Session a' });
    const attribute = button.getAttribute('aria-pressed');
    expect(attribute).toBe('true');
    await userEvent.click(button);
    fireEvent.contextMenu(button);

    expect(toggle).toHaveBeenCalledWith(row.sessions);
    expect(onOpenMenu).not.toHaveBeenCalled();
    const bin = screen.queryByRole('button', { name: 'Delete' });
    expect(bin).toBeNull();
  });

  test.each([
    [
      true,
      true,
      true,
    ],
    [
      true,
      'mixed',
      true,
    ],
    [
      true,
      false,
      false,
    ],
    [
      false,
      true,
      false,
    ],
  ] as const)('picking %s with its tick %s marks the row as picked: %s', (active, tick, marked) => {
    const selection = fixtureSelection({
      active,
      stateOf: () => {
        return tick;
      },
    });

    render(
      <ul>
        <SessionListRow
          row={fixtureRow('a')}
          continuation={false}
          context={fixtureContext({ selection })}
        />
      </ul>,
    );

    const picked = screen.getByRole('listitem').hasAttribute('data-picked');
    expect(picked).toBe(marked);
  });

  test('shows its box only in selection mode, where it picks the row', () => {
    const toggle = vi.fn();
    const row = fixtureRow('a');

    const list = (active: boolean): ReactElement => {
      return (
        <ul>
          <SessionListRow
            row={row}
            continuation={false}
            context={fixtureContext({
              selection: fixtureSelection({
                active,
                toggle,
              }),
            })}
          />
        </ul>
      );
    };

    const { rerender } = render(list(false));
    const hidden = screen.queryByRole('checkbox');
    expect(hidden).toBeNull();

    rerender(list(true));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Session a' }));
    expect(toggle).toHaveBeenCalledWith(row.sessions);
  });

  test('picks with a modifier, and reaches with Shift, without opening', () => {
    const toggle = vi.fn();
    const onExtendSelection = vi.fn();
    const onSelect = vi.fn();
    const row = fixtureRow('a');

    render(
      <ul>
        <SessionListRow
          row={row}
          continuation={false}
          context={fixtureContext({
            selection: fixtureSelection({ toggle }),
            onExtendSelection,
            onSelect,
          })}
        />
      </ul>,
    );

    const button = screen.getByRole('button', { name: 'Session a' });
    fireEvent.click(button, { metaKey: true });
    fireEvent.click(button, { ctrlKey: true });
    expect(toggle).toHaveBeenCalledTimes(2);
    expect(toggle).toHaveBeenCalledWith(row.sessions);

    fireEvent.click(button, { shiftKey: true });
    expect(onExtendSelection).toHaveBeenCalledWith(row);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test('asks to delete the row from its bin and the keyboard, or all that is picked', async () => {
    const onDelete = vi.fn();
    const row = fixtureRow('a', { sessions: [fixtureSession('a'), fixtureSession('a2')] });
    const picked = [fixtureSession('b')];

    const list = (selectedSessions: readonly SessionSummary[]): ReactElement => {
      return (
        <ul>
          <SessionListRow
            row={row}
            continuation={false}
            context={fixtureContext({
              onDelete,
              selection: fixtureSelection({ selectedSessions }),
            })}
          />
        </ul>
      );
    };

    const { rerender } = render(list([]));

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const button = screen.getByRole('button', { name: 'Session a' });
    fireEvent.keyDown(button, { key: 'Delete' });
    fireEvent.keyDown(button, { key: 'Backspace' });
    fireEvent.keyDown(button, { key: 'a' });

    expect(onDelete.mock.calls).toEqual([
      [row.sessions],
      [row.sessions],
      [row.sessions],
    ]);

    rerender(list(picked));
    fireEvent.keyDown(button, { key: 'Delete' });
    expect(onDelete).toHaveBeenLastCalledWith(picked);
  });

  test('carries a thread toggle, its agent and its project, and no preview line', async () => {
    const onToggleThread = vi.fn();
    const row = fixtureRow('a', {
      partCount: 3,
      session: fixtureSession('a', { preview: 'first words' }),
    });

    render(
      <ul>
        <SessionListRow
          row={row}
          continuation={false}
          context={fixtureContext({
            onToggleThread,
            projectNames: new Map([['claude:p', 'webapp']]),
          })}
        />
      </ul>,
    );

    await userEvent.click(screen.getByRole('button', { name: '3 parts' }));

    expect(onToggleThread).toHaveBeenCalledWith('thread-a');
    const firstWordsText = screen.queryByText('first words');
    expect(firstWordsText).toBeNull();
    const claudeCodeText = screen.getByText('Claude Code');
    expect(claudeCodeText).toBeDefined();
    const messagesText = screen.getByText('3 messages');
    expect(messagesText).toBeDefined();
    const webappText = screen.getByText('webapp');
    expect(webappText).toBeDefined();
  });
});
