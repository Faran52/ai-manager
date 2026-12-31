import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { HealthHeader } from './HealthHeader';

test('leads with the verdict', () => {
  const { rerender } = render(
    <HealthHeader flagged={0} />,
  );
  const healthy = screen.getByRole('heading', { name: 'Configured agents look healthy' });
  expect(healthy).toBeDefined();

  rerender(
    <HealthHeader flagged={1} />,
  );

  const flagged = screen.getByRole('heading', { name: '1 agent needs attention' });
  expect(flagged).toBeDefined();
});
