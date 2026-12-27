import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
  vi,
} from 'vitest';

import { FunnelMenu, type FunnelMenuProps } from './FunnelMenu';

const renderMenu = (props: Partial<FunnelMenuProps> = {}): FunnelMenuProps => {
  const merged: FunnelMenuProps = {
    label: 'Filter and sort',
    dateFilter: 'all',
    onDateFilterChange: vi.fn(),
    order: 'newest',
    onOrderChange: vi.fn(),
    ...props,
  };

  render(<FunnelMenu {...merged} />);

  return merged;
};

const open = async (): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: 'Filter and sort' }));
};

const openSub = async (name: RegExp): Promise<void> => {
  const menuitem = await screen.findByRole('menuitem', { name });
  await userEvent.click(menuitem);
};

describe('FunnelMenu', () => {
  test('reads the list from either end of its history', async () => {
    const { onOrderChange } = renderMenu();

    await open();
    const oldestFirstMenuitemradio = await screen.findByRole('menuitemradio', { name: 'Oldest first' });
    await userEvent.click(oldestFirstMenuitemradio);

    expect(onOrderChange).toHaveBeenCalledWith('oldest');
  });

  test('narrows to a rolling date window', async () => {
    const { onDateFilterChange } = renderMenu();

    await open();
    await openSub(/Date/u);
    const lastDaysMenuitemradio = await screen.findByRole('menuitemradio', { name: 'Last 7 days' });
    await userEvent.click(lastDaysMenuitemradio);

    expect(onDateFilterChange).toHaveBeenCalledWith('week');
  });

  test('leaves agents out when the column offers none', async () => {
    renderMenu();

    await open();

    const agentsMenuitem = screen.queryByRole('menuitem', { name: /Agents/u });
    expect(agentsMenuitem).toBeNull();
  });

  test('offers the whole agent set, with the empty ones inert', async () => {
    const onToggle = vi.fn();
    const onClear = vi.fn();

    renderMenu({
      agents: {
        counts: new Map([['claude', 4], ['codex', 2]]),
        active: ['codex'],
        onToggle,
        onClear,
      },
    });

    await open();
    await openSub(/Agents/u);

    const antigravity = await screen.findByRole('menuitemcheckbox', { name: /Antigravity/u });

    const attribute = antigravity.getAttribute('aria-disabled');
    expect(attribute).toBe('true');
    await userEvent.click(antigravity);
    expect(onToggle).not.toHaveBeenCalled();

    const claudeCodeMenuitemcheckbox = await screen.findByRole('menuitemcheckbox', { name: /Claude Code/u });
    await userEvent.click(claudeCodeMenuitemcheckbox);
    expect(onToggle).toHaveBeenCalledWith('claude');

    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: /All agents/u }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test('checks every agent, empty ones included, while nothing narrows the list', async () => {
    renderMenu({
      agents: {
        counts: new Map([['claude', 4], ['codex', 2]]),
        active: [],
        onToggle: vi.fn(),
        onClear: vi.fn(),
      },
    });

    await open();
    await openSub(/Agents/u);

    const claudeCodeMenuitemcheckbox = await screen.findByRole('menuitemcheckbox', {
      name: /Claude Code/u,
      checked: true,
    });
    expect(claudeCodeMenuitemcheckbox).toBeDefined();

    const attribute = screen.getByRole('menuitemcheckbox', {
      name: /Antigravity/u,
      checked: true,
    }).getAttribute('aria-disabled');
    expect(attribute).toBe('true');
  });

  test('marks its trigger once a filter is narrowing the list', () => {
    renderMenu({ dateFilter: 'month' });

    expect(screen.getByRole('button', { name: 'Filter and sort' }).dataset.active).toBe('true');
  });

  test('leaves the trigger unmarked when nothing is narrowed', () => {
    renderMenu();

    expect(screen.getByRole('button', { name: 'Filter and sort' }).dataset.active).toBe('false');
  });
});
