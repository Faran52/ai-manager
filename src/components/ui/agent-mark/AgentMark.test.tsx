import { render, screen } from '@testing-library/react';

import { AgentMark } from './AgentMark';

test('draws the agent initials on the agent hue', () => {
  render(<AgentMark agent="claude" />);

  const mark = screen.getByText('CC');

  const attribute = mark.getAttribute('data-agent');
  expect(attribute).toBe('claude');
});

test('keeps two letters of a single-word agent name', () => {
  render(<AgentMark agent="cursor" />);

  const cuText = screen.getByText('Cu');
  expect(cuText).toBeDefined();
});
