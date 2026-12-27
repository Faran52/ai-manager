import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { Switch } from './Switch';

describe('Switch', () => {
  test('reports its state through the switch role', () => {
    render(
      <Switch
        checked
        label="Sidechains"
        onChange={vi.fn()}
      />,
    );

    const attribute = screen.getByRole('switch', { name: 'Sidechains' }).getAttribute('aria-checked');

    expect(attribute)
      .toBe('true');
  });

  test('sends the next state when clicked', async () => {
    const onChange = vi.fn();

    render(
      <Switch
        checked={false}
        label="Sidechains"
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByRole('switch'));

    expect(onChange).toHaveBeenCalledWith(true);
  });

  test('toggles from the keyboard', async () => {
    const onChange = vi.fn();

    render(
      <Switch
        checked={false}
        label="Sidechains"
        onChange={onChange}
      />,
    );

    await userEvent.tab();
    await userEvent.keyboard(' ');

    expect(onChange).toHaveBeenCalledWith(true);
  });

  test('stays put while disabled', async () => {
    const onChange = vi.fn();

    render(
      <Switch
        checked
        disabled
        label="Sidechains"
        onChange={onChange}
      />,
    );

    await userEvent.click(screen.getByRole('switch'));

    expect(onChange).not.toHaveBeenCalled();
  });
});
