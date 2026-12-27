import {
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { Menu } from './Menu';
import { MenuRadioGroup } from './MenuRadioItem';

const OPTIONS = [
  {
    value: 'newest',
    label: 'Newest first',
  },
  {
    value: 'oldest',
    label: 'Oldest first',
  },
];

const open = async (onChange = vi.fn()): Promise<void> => {
  render(
    <Menu label="Order" trigger={<button type="button">Open</button>}>
      <MenuRadioGroup
        options={OPTIONS}
        value="newest"
        onChange={onChange}
      />
    </Menu>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
};

test('marks only the value in force', async () => {
  await open();

  const attribute = screen.getByRole('menuitemradio', { name: 'Newest first' }).getAttribute('aria-checked');

  expect(attribute)
    .toBe('true');

  const ariaCheckedAttribute = screen.getByRole('menuitemradio', { name: 'Oldest first' }).getAttribute('aria-checked');

  expect(ariaCheckedAttribute)
    .toBe('false');
});

test('reports the chosen value and closes', async () => {
  const onChange = vi.fn();

  await open(onChange);
  await userEvent.click(screen.getByRole('menuitemradio', { name: 'Oldest first' }));

  expect(onChange).toHaveBeenCalledWith('oldest');

  await waitFor(() => {
    const menu = screen.queryByRole('menu');
    expect(menu).toBeNull();
  });
});
