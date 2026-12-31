import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { SessionSelectionBar } from './SessionSelectionBar';

test('exports or deletes, and says how many would go', async () => {
  const onDelete = vi.fn();
  const onExport = vi.fn();

  render(
    <SessionSelectionBar
      selectedCount={2}
      onDelete={onDelete}
      onExport={onExport}
    />,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Export' }));
  expect(onExport).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }));
  expect(onDelete).toHaveBeenCalledOnce();
});

test('locks both while one is running', async () => {
  const act = vi.fn();

  render(
    <SessionSelectionBar
      busy
      selectedCount={3}
      onDelete={act}
      onExport={act}
    />,
  );

  for (const button of screen.getAllByRole('button')) {
    await userEvent.click(button);
  }

  expect(act).not.toHaveBeenCalled();
});
