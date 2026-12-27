import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { StatusBadge } from './StatusBadge';

test('marks a call still waiting on its result', () => {
  render(<StatusBadge status="ok" pending />);

  const pendingText = screen.getByText('Pending');
  expect(pendingText).toBeDefined();
  const statusBadgePending = document.querySelector('[data-status-badge="pending"]');
  expect(statusBadgePending).not.toBeNull();
});

test('marks a failure or an interruption, and says nothing of success', () => {
  const { rerender } = render(<StatusBadge status="ok" pending={false} />);

  const statusBadge = document.querySelector('[data-status-badge]');
  expect(statusBadge).toBeNull();

  rerender(<StatusBadge status="error" pending={false} />);
  const errorText = screen.getByText('Error');
  expect(errorText).toBeDefined();
  const statusBadgeError = document.querySelector('[data-status-badge="error"]');
  expect(statusBadgeError).not.toBeNull();

  rerender(<StatusBadge status="interrupted" pending={false} />);
  const interruptedText = screen.getByText('Interrupted');
  expect(interruptedText).toBeDefined();
});
