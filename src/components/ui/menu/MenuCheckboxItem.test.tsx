import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { Menu } from './Menu';
import { MenuCheckboxItem } from './MenuCheckboxItem';

const open = async (
  checked: boolean,
  onChange = vi.fn(),
  disabled = false,
): Promise<void> => {
  render(
    <Menu label="Filters" trigger={<button type="button">Open</button>}>
      <MenuCheckboxItem
        checked={checked}
        hint={12}
        onChange={onChange}
        disabled={disabled}
      >
        Claude Code
      </MenuCheckboxItem>
    </Menu>,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Open' }));
};

test('reports its checked state and its count', async () => {
  await open(true);

  const item = screen.getByRole('menuitemcheckbox', { name: /Claude Code/ });

  const attribute = item.getAttribute('aria-checked');
  expect(attribute).toBe('true');
  expect(item.textContent).toContain('12');
});

test('reports a change with the next state', async () => {
  const onChange = vi.fn();

  await open(false, onChange);
  await userEvent.click(screen.getByRole('menuitemcheckbox', { name: /Claude Code/ }));

  expect(onChange).toHaveBeenCalledWith(true);
});

test('keeps the menu open after a tick', async () => {
  await open(false);
  await userEvent.click(screen.getByRole('menuitemcheckbox', { name: /Claude Code/ }));

  const menu = screen.getByRole('menu');
  expect(menu).toBeDefined();
});

test('a disabled row shows its state but does not tick', async () => {
  const onChange = vi.fn();

  await open(true, onChange, true);
  const item = screen.getByRole('menuitemcheckbox', { name: /Claude Code/ });

  const attribute = item.getAttribute('aria-disabled');
  expect(attribute).toBe('true');
  const ariaCheckedAttribute = item.getAttribute('aria-checked');
  expect(ariaCheckedAttribute).toBe('true');

  await userEvent.click(item);

  expect(onChange).not.toHaveBeenCalled();
});
