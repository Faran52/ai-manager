import {
  render,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { ToastStack } from './ToastStack';

import type { ComponentProps } from 'react';

test('stays mounted as a live region with nothing to show', () => {
  render(<ToastStack toasts={[]} onDismiss={vi.fn()} />);

  const status = screen.getByRole('status');
  expect(status).toBeDefined();
});

test('shows every active toast', () => {
  const toasts: ComponentProps<typeof ToastStack>['toasts'] = [
    {
      id: 1,
      text: 'First',
      variant: 'info',
    },
    {
      id: 2,
      text: 'Second',
      variant: 'error',
    },
  ];

  render(
    <ToastStack
      toasts={toasts}
      onDismiss={vi.fn()}
    />,
  );

  const firstText = screen.getByText('First');
  expect(firstText).toBeDefined();
  const secondText = screen.getByText('Second');
  expect(secondText).toBeDefined();
});

test('dismisses only the toast whose close button was pressed', async () => {
  const onDismiss = vi.fn();

  const toasts: ComponentProps<typeof ToastStack>['toasts'] = [
    {
      id: 1,
      text: 'First',
      variant: 'info',
    },
    {
      id: 2,
      text: 'Second',
      variant: 'info',
    },
  ];

  render(
    <ToastStack
      toasts={toasts}
      onDismiss={onDismiss}
    />,
  );

  const second = screen.getByText('Second').closest<HTMLElement>('[data-toast]');

  if (second == null) {
    throw new Error('the second toast never rendered');
  }

  await userEvent.click(within(second).getByRole('button', { name: 'Close notification' }));

  expect(onDismiss).toHaveBeenCalledTimes(1);
  expect(onDismiss).toHaveBeenCalledWith(2);
});
