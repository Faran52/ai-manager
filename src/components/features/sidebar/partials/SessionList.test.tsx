import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { render } from '@mocks/render';
import { fixtureContext, fixtureRow } from '@mocks/sessionRowFixtures';

import { SessionList, type SessionListProps } from './SessionList';

import type { ComponentProps } from 'react';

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

    const noSessionsYetText = screen.getByText('No sessions yet');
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

    const noSessionsMatchText = screen.getByText('No sessions match');
    expect(noSessionsMatchText).toBeDefined();
  });
});
