import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { render } from '@mocks/render';

import { SessionSelectionBar } from './SessionSelectionBar';

const noop = (): void => {
  return undefined;
};

test('toggles all sessions and enables the actions only with a selection', async () => {
  const onToggleAll = vi.fn();
  const onDelete = vi.fn();
  const { rerender } = render(
    <SessionSelectionBar
      selectedCount={0}
      allSelected={false}
      onToggleAll={onToggleAll}
      onDelete={onDelete}
      onExport={noop}
    />,
  );

  const attribute = screen.getByRole('button', { name: 'Delete selected' }).hasAttribute('disabled');
  expect(attribute).toBe(true);
  const exportButton = screen.getByRole('button', { name: 'Export the selected sessions' });
  const disabledAttribute = exportButton.hasAttribute('disabled');
  expect(disabledAttribute).toBe(true);

  await userEvent.click(screen.getByRole('button', { name: 'Select all sessions' }));
  expect(onToggleAll).toHaveBeenCalled();

  rerender(
    <SessionSelectionBar
      selectedCount={2}
      allSelected
      onToggleAll={onToggleAll}
      onDelete={onDelete}
      onExport={noop}
    />,
  );

  const selectedText = screen.getByText('2 selected');
  expect(selectedText).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Clear selected sessions' }));
  await userEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
  expect(onDelete).toHaveBeenCalled();
});

test('exports the selection', async () => {
  const onExport = vi.fn();

  render(
    <SessionSelectionBar
      selectedCount={3}
      allSelected={false}
      onToggleAll={noop}
      onDelete={noop}
      onExport={onExport}
    />,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Export the selected sessions' }));
  expect(onExport).toHaveBeenCalledTimes(1);
});

test('locks every action while one is running', () => {
  render(
    <SessionSelectionBar
      selectedCount={3}
      allSelected={false}
      onToggleAll={noop}
      onDelete={noop}
      onExport={noop}
      busy
    />,
  );

  const attribute = screen.getByRole('button', { name: 'Export the selected sessions' }).hasAttribute('disabled');
  expect(attribute).toBe(true);
  const disabledAttribute = screen.getByRole('button', { name: 'Delete selected' }).hasAttribute('disabled');
  expect(disabledAttribute).toBe(true);
});
