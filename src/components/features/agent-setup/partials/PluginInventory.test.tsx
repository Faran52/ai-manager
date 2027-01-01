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
  const installedPlugin: InstalledPlugin = {
    id: 'review@official',
    marketplace: 'official',
    scope: 'user',
    enabled: true,
    version: '1.0.0',
    knownMarketplace: true,
    ...overrides,
  };
  return installedPlugin;
};

const sleeping = plugin({
  id: 'sleeping@official',
  enabled: false,
});

const noToggle = (): Promise<void> => {
  return Promise.resolve();
};

const names = (): readonly (string | undefined)[] => {
  return screen.getAllByRole('switch')
    .map((control) => {
      return control.closest('label')?.textContent;
    });
};

test('lists plugins by name with their version and state', () => {
  const plugins = [sleeping, plugin()];
  render(<PluginInventory plugins={plugins} onToggle={noToggle} />);

  const secondNames = names();
  expect(secondNames).toEqual(['review', 'sleeping']);
  const texts = screen.getAllByText('1.0.0');
  expect(texts).toHaveLength(2);
  const attribute = screen.getByRole('switch', { name: 'review' }).getAttribute('aria-checked');
  expect(attribute).toBe('true');

  const ariaCheckedAttribute = screen.getByRole('switch', { name: 'sleeping' }).getAttribute('aria-checked');

  expect(ariaCheckedAttribute)
    .toBe('false');
});

test('keeps a row in place when its plugin toggles', () => {
  const rows = [plugin(), sleeping];
  const { rerender } = render(<PluginInventory plugins={rows} onToggle={noToggle} />);

  rerender(
    <PluginInventory
      plugins={rows
        .map((row) => {
          const entry = {
            ...row,
            enabled: !row.enabled,
          };
          return entry;
        })}
      onToggle={noToggle}
    />,
  );

  const secondNames = names();
  expect(secondNames).toEqual(['review', 'sleeping']);
});

test('names an unknown marketplace and leaves a known one out', () => {
  const plugins = [
    plugin(),
    plugin({
      id: 'stray@somewhere',
      marketplace: 'somewhere',
      knownMarketplace: false,
    }),
  ];

  render(
    <PluginInventory
      plugins={plugins}
      onToggle={noToggle}
    />,
  );

  const somewhereText = screen.getByText('somewhere ?');
  expect(somewhereText).toBeDefined();
  const officialText = screen.queryByText('official');
  expect(officialText).toBeNull();
});

test('says none when no plugins are installed', () => {
  render(<PluginInventory plugins={[]} onToggle={noToggle} />);

  const noneText = screen.getByText('None');
  expect(noneText).toBeDefined();
  const switchSwitch = screen.queryByRole('switch');
  expect(switchSwitch).toBeNull();
});

test('toggles a plugin through the provided handler', async () => {
  const onToggle = vi.fn(noToggle);

  const plugins = [plugin()];
  render(<PluginInventory plugins={plugins} onToggle={onToggle} />);
  await userEvent.click(screen.getByRole('switch', { name: 'review' }));

  expect(onToggle).toHaveBeenCalledExactlyOnceWith(plugin());
});

test('shows a failure from the toggle handler', async () => {
  const plugins = [plugin()];

  render(
    <PluginInventory
      plugins={plugins}
      onToggle={() => {
        const error = new Error('the cli refused');
        return Promise.reject(error);
      }}
    />,
  );

  await userEvent.click(screen.getByRole('switch', { name: 'review' }));

  const theCliRefusedText = await screen.findByText('the cli refused');
  expect(theCliRefusedText).toBeDefined();
});

test('a cut plugin name keeps its full text in a title', () => {
  const plugins = [plugin()];
  render(<PluginInventory plugins={plugins} onToggle={noToggle} />);

  const named = screen.getAllByTitle(/^review@/u);
  expect(named).toHaveLength(1);
});
