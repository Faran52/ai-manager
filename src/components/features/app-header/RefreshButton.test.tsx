import { ToastProvider } from '@burni-ui/react';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { RefreshButton } from './RefreshButton';

afterEach(() => {
  vi.useRealTimers();
});

test('reloads once, and says it is refreshing for three seconds', async () => {
  vi.useFakeTimers();
  const onReload = vi.fn();

  render(
    <ToastProvider>
      <RefreshButton onReload={onReload} />
    </ToastProvider>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Refresh conversation history' }));

  await act(async () => {
    await vi.advanceTimersByTimeAsync(50);
  });

  const busy = screen.getByRole('button', { name: 'Refreshing conversation history' });
  fireEvent.click(busy);

  expect(screen.getByRole('status').textContent).toBe('Refreshing conversation history…');
  expect(onReload).toHaveBeenCalledOnce();

  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });

  const ready = screen.getByRole('button', { name: 'Refresh conversation history' });
  expect(ready).toBeDefined();
});
