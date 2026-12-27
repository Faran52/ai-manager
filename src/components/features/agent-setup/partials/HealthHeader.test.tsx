import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { HealthHeader } from './HealthHeader';

test('leads with the verdict, and how many agents are set up', () => {
  const { rerender } = render(
    <HealthHeader
      configured={2}
      total={8}
      flagged={0}
    />,
  );
  const verdict = screen.getByRole('heading', { name: 'Configured agents look healthy' });

  expect(verdict.className).not.toContain('text-warn');
  const ofAgentsSetText = screen.getByText('2 of 8 agents set up');
  expect(ofAgentsSetText).toBeDefined();

  rerender(
    <HealthHeader
      configured={2}
      total={8}
      flagged={1}
    />,
  );

  expect(screen.getByRole('heading', { name: '1 agent needs attention' }).className)
    .toContain('text-warn');
});
