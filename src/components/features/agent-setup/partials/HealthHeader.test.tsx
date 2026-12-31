import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { HealthHeader } from './HealthHeader';

test('leads with the verdict', () => {
  const { rerender } = render(
    <HealthHeader flagged={0} />,
  );
  const verdict = screen.getByRole('heading', { name: 'Configured agents look healthy' });

  expect(verdict.className).not.toContain('text-warn');

  rerender(
    <HealthHeader flagged={1} />,
  );

  expect(screen.getByRole('heading', { name: '1 agent needs attention' }).className)
    .toContain('text-warn');
});
