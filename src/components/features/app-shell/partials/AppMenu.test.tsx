import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { AppMenu } from './AppMenu';

test('carries what the macOS menu bar carries, and runs what is chosen', async () => {
  const onCommand = vi.fn();

  render(<AppMenu onCommand={onCommand} />);
  await userEvent.click(screen.getByRole('button', { name: 'Menu' }));

  const items = await screen.findAllByRole('menuitem');

  const mapped = items
    .map((item) => {
      return item.textContent;
    });

  expect(mapped).toEqual([
    'About',
    'Settings',
    'Sessions',
    'Analytics',
    'Health',
    'Refresh conversation history',
    'Keyboard shortcuts',
  ]);

  await userEvent.click(screen.getByRole('menuitem', { name: 'Settings' }));

  expect(onCommand.mock.calls).toEqual([['settings']]);
});
