import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { StatusBadge } from './StatusBadge';

test('marks a call still waiting on its result', () => {
  render(<StatusBadge status="ok" pending />);

  expect(screen.getByText('Pending')).toBeDefined();
  expect(document.querySelector('[data-status-badge="pending"]')).not.toBeNull();
});

test('marks a failure or an interruption, and says nothing of success', () => {
  const { rerender } = render(<StatusBadge status="ok" pending={false} />);

  expect(document.querySelector('[data-status-badge]')).toBeNull();

  rerender(<StatusBadge status="error" pending={false} />);
  expect(screen.getByText('Error')).toBeDefined();
  expect(document.querySelector('[data-status-badge="error"]')).not.toBeNull();

  rerender(<StatusBadge status="interrupted" pending={false} />);
  expect(screen.getByText('Interrupted')).toBeDefined();
});
