import { render, screen } from '@testing-library/react';

import { CodeBlock } from './CodeBlock';

test('highlights a fenced code block', () => {
  render(<CodeBlock code="const answer = 42;" language="typescript" />);

  const answerText = screen.getByText('answer');
  expect(answerText).toBeDefined();
  const preElement = document.querySelector('pre');
  expect(preElement).not.toBeNull();
});

test('renders repeated and empty lines without key collisions', () => {
  render(<CodeBlock code={'}\n}\n\n}'} language="typescript" />);

  const lines = document.querySelectorAll('.burni-code-block__line');

  expect(lines).toHaveLength(4);
});
