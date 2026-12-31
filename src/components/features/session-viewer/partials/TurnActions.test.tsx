import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { TurnActions } from './TurnActions';

test('offers a copy of the turn and its raw text', async () => {
  const onToggleRaw = vi.fn();

  render(
    <TurnActions
      text="**bold**"
      raw={false}
      onToggleRaw={onToggleRaw}
    />,
  );

  const copy = screen.getByRole('button', { name: 'Copy' });
  expect(copy).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Raw' }));
  expect(onToggleRaw).toHaveBeenCalledOnce();
});
