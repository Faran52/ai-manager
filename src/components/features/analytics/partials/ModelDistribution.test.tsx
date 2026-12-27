import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { ModelDistribution } from './ModelDistribution';

import type { StatsModelUsage } from '@services/stats/statsService';

const model = (name: string, tokens: number, costUsd?: number): StatsModelUsage => {
  return {
    model: name,
    requests: 1,
    inputTokens: tokens,
    outputTokens: 0,
    costUsd,
  };
};

test('shows a cost where one is known and none for the rest', () => {
  render(<ModelDistribution models={[model('priced', 10, 1), model('unpriced', 5)]} />);

  expect(screen.getByText('$1.00')).toBeDefined();
  expect(screen.getAllByText(/\$/u)).toHaveLength(1);
});

test('stops at five models until asked for the rest', async () => {
  const models = Array.from({ length: 7 }, (_unused, index) => {
    return model(`model-${String(index)}`, 10 - index);
  });

  render(<ModelDistribution models={models} />);
  expect(screen.queryByText('model-5')).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Show all 7' }));
  expect(screen.getByText('model-6')).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
  expect(screen.queryByText('model-5')).toBeNull();
});

test('says so when no model has any tokens', () => {
  render(<ModelDistribution models={[model('<synthetic>', 0)]} />);

  expect(screen.getByText('No model usage recorded.')).toBeDefined();
});
