import { render, screen } from '@testing-library/react';

import { SectionHeader } from './SectionHeader';

test('renders a labelled section icon and action', () => {
  render(
    <SectionHeader
      icon={<i>icon</i>}
      label="Projects"
      action={<button type="button">Action</button>}
    />,
  );

  const iconText = screen.getByText('icon');
  expect(iconText).toBeDefined();
  const projectsText = screen.getByText('Projects');
  expect(projectsText).toBeDefined();
  const actionButton = screen.getByRole('button', { name: 'Action' });
  expect(actionButton).toBeDefined();
});

test('shows a running total beside the label when given one', () => {
  render(
    <SectionHeader
      icon={<i>icon</i>}
      label="Sessions"
      count={8}
    />,
  );

  const text = screen.getByText('8');
  expect(text).toBeDefined();
});
