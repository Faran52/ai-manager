import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { TickBox } from './TickBox';

test.each([
  [true, 'true'],
  [false, 'false'],
  ['mixed', 'mixed'],
] as const)('reads %s to a screen reader, and answers mouse and keyboard', async (state, spoken) => {
  const onToggle = vi.fn();

  render(
    <TickBox
      state={state}
      label="Select Today"
      onToggle={onToggle}
    />,
  );

  const box = screen.getByRole('checkbox', { name: 'Select Today' });
  const checked = box.getAttribute('aria-checked');
  expect(checked).toBe(spoken);

  await userEvent.click(box);
  await userEvent.keyboard(' ');
  expect(onToggle).toHaveBeenCalledTimes(2);
});
