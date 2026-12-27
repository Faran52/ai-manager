import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { DividerLabel } from './DividerLabel';

test('names the break it draws, for a screen reader as well as the eye', () => {
  render(<DividerLabel label="today" />);

  const todaySeparator = screen.getByRole('separator', { name: 'today' });
  expect(todaySeparator).toBeDefined();
  const todayText = screen.getByText('today');
  expect(todayText).toBeDefined();
});
