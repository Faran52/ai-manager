import { render, screen } from '@testing-library/react';
import {
  expect,
  test,
  vi,
} from 'vitest';

import {
  defaultMessageFilters,
  type MessageFilters,
  toggleMessageFilter,
} from '../utils/messageFilterUtils';

import { SessionHeader } from './SessionHeader';

const header = (filters: MessageFilters): void => {
  render(
    <SessionHeader
      title="Login fix"
      agent="claude"
      profile={undefined}
      model={undefined}
      gitBranch={undefined}
      messageCount={3}
      loadedCount={3}
      visibleCount={1}
      syncing={false}
      filters={filters}
      detailsOpen={false}
      menu={null}
      onFiltersChange={vi.fn()}
      onToggleDetails={vi.fn()}
    />,
  );
};

test('counts the whole chat while nothing is filtered', () => {
  header(defaultMessageFilters());

  const count = screen.getByText('3 messages');
  expect(count).toBeDefined();
});

test('counts what a filter leaves on screen', () => {
  const withoutThinking = toggleMessageFilter(defaultMessageFilters(), 'thinking');
  header(withoutThinking);

  const count = screen.getByText('1 of 3 items shown');
  expect(count).toBeDefined();
});
