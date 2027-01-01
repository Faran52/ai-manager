import { render, screen } from '@testing-library/react';

import { TodoList } from './TodoList';

test('renders todo statuses and active wording', () => {
  const todos = [
    {
      content: 'done',
      status: 'completed',
    },
    {
      content: 'ship',
      status: 'in_progress',
      activeForm: 'shipping',
    },
    {
      content: 'later',
      status: 'pending',
    },
  ];

  render(
    <TodoList todos={todos} />,
  );

  const doneText = screen.getByText('done');
  expect(doneText).toBeDefined();
  const shippingText = screen.getByText('shipping');
  expect(shippingText).toBeDefined();
  const laterText = screen.getByText('later');
  expect(laterText).toBeDefined();

  const ticks = screen
    .getAllByRole('listitem')
    .map((item) => {
      return item.textContent.includes('✓');
    });

  expect(ticks).toEqual([
    true,
    false,
    false,
  ]);
});
