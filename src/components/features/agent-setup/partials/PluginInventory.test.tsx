import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { PluginInventory } from './PluginInventory';

import type { InstalledPlugin } from '@services/agents/agentsService';

const plugin = (overrides: Partial<InstalledPlugin> = {}): InstalledPlugin => {
  return {
    id: 'review@official',
    marketplace: 'official',
    scope: 'user',
    enabled: true,
    version: '1.0.0',
    knownMarketplace: true,
    ...overrides,
  };
};

const sleeping = plugin({
  id: 'sleeping@official',
  enabled: false,
});

const noToggle = (): Promise<void> => {
  return Promise.resolve();
};

const names = (): readonly (string | null)[] => {
  return screen.getAllByRole('switch').map((control) => {
    return control.getAttribute('aria-label');
  });
};

test('lists plugins by name with their version and state', () => {
  render(<PluginInventory plugins={[sleeping, plugin()]} onToggle={noToggle} />);

  expect(names()).toEqual(['review', 'sleeping']);
  expect(screen.getAllByText('1.0.0')).toHaveLength(2);
  expect(screen.getByRole('switch', { name: 'review' }).getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('switch', { name: 'sleeping' }).getAttribute('aria-checked'))
    .toBe('false');
});

test('keeps a row in place when its plugin toggles', () => {
  const rows = [plugin(), sleeping];
  const { rerender } = render(<PluginInventory plugins={rows} onToggle={noToggle} />);

  rerender(
    <PluginInventory
      plugins={rows.map((row) => {
        return {
          ...row,
          enabled: !row.enabled,
        };
      })}
      onToggle={noToggle}
    />,
  );

  expect(names()).toEqual(['review', 'sleeping']);
});

test('names an unknown marketplace and leaves a known one out', () => {
  render(
    <PluginInventory
      plugins={[
        plugin(),
        plugin({
          id: 'stray@somewhere',
          marketplace: 'somewhere',
          knownMarketplace: false,
        }),
      ]}
      onToggle={noToggle}
    />,
  );

  expect(screen.getByText('somewhere ?')).toBeDefined();
  expect(screen.queryByText('official')).toBeNull();
});

test('says none when no plugins are installed', () => {
  render(<PluginInventory plugins={[]} onToggle={noToggle} />);

  expect(screen.getByText('None')).toBeDefined();
  expect(screen.queryByRole('switch')).toBeNull();
});

test('toggles a plugin through the provided handler', async () => {
  const onToggle = vi.fn(noToggle);

  render(<PluginInventory plugins={[plugin()]} onToggle={onToggle} />);
  await userEvent.click(screen.getByRole('switch', { name: 'review' }));

  expect(onToggle).toHaveBeenCalledExactlyOnceWith(plugin());
});

test('shows a failure from the toggle handler', async () => {
  render(
    <PluginInventory
      plugins={[plugin()]}
      onToggle={() => {
        return Promise.reject(new Error('the cli refused'));
      }}
    />,
  );
  await userEvent.click(screen.getByRole('switch', { name: 'review' }));

  expect(await screen.findByText('the cli refused')).toBeDefined();
});
