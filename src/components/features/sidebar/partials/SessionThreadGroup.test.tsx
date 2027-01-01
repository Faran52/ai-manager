import {
  render,
  screen,
} from '@testing-library/react';
import { expect, test } from 'vitest';

import { fixtureContext, fixtureRow } from '@mocks/sessionRowFixtures';

import { SessionThreadGroup } from './SessionThreadGroup';

test('shows the parts only while the thread is expanded', () => {
  const head = fixtureRow('a', { partCount: 2 });
  const parts = [fixtureRow('b', {
    threadKey: 'thread-a',
    continuation: true,
  })];
  const collapse = { duration: 0 };
  const { rerender } = render(
    <ul>
      <SessionThreadGroup
        head={head}
        parts={parts}
        context={fixtureContext()}
        collapse={collapse}
      />
    </ul>,
  );

  const sessionBText = screen.queryByText('Session b');
  expect(sessionBText).toBeNull();
  const [group] = screen.getAllByRole('listitem');
  const shut = group?.hasAttribute('data-open-thread');
  expect(shut).toBe(false);

  const secondCollapse = { duration: 0 };

  rerender(
    <ul>
      <SessionThreadGroup
        head={head}
        parts={parts}
        context={fixtureContext({ expandedThreads: ['thread-a'] })}
        collapse={secondCollapse}
      />
    </ul>,
  );

  const secondSessionBText = screen.getByText('Session b');
  expect(secondSessionBText).toBeDefined();
  const open = group?.hasAttribute('data-open-thread');
  expect(open).toBe(true);
});
