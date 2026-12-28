import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { render } from '@mocks/render';

import { ModelDistribution } from './ModelDistribution';

import type { StatsModelUsage } from '@services/stats/statsService';

const model = (name: string, tokens: number, costUsd?: number): StatsModelUsage => {
  const statsModelUsage: StatsModelUsage = {
    model: name,
    requests: 1,
    inputTokens: tokens,
    outputTokens: 0,
    costUsd,
  };
  return statsModelUsage;
};

test('shows a cost where one is known and none for the rest', () => {
  const models = [model('priced', 10, 1), model('unpriced', 5)];
  render(<ModelDistribution models={models} />);

  const text = screen.getByText('$1.00');
  expect(text).toBeDefined();
  const texts = screen.getAllByText(/\$/u);
  expect(texts).toHaveLength(1);
});

test('stops at five models until asked for the rest', async () => {
  const models = Array.from({ length: 7 }, (_unused, index) => {
    return model(`model-${String(index)}`, 10 - index);
  });

  render(<ModelDistribution models={models} />);
  const modelText = screen.queryByText('model-5');
  expect(modelText).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: 'Show all 7' }));
  const secondModelText = screen.getByText('model-6');
  expect(secondModelText).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: 'Show fewer' }));
  const thirdModelText = screen.queryByText('model-5');
  expect(thirdModelText).toBeNull();
});

test('says so when no model has any tokens', () => {
  const models = [model('<synthetic>', 0)];
  render(<ModelDistribution models={models} />);

  const noModelUsageText = screen.getByText('No model usage recorded.');
  expect(noModelUsageText).toBeDefined();
});
