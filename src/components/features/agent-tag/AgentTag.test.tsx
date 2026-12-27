import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { AgentTag } from './AgentTag';

test('labels a agent with its visual identity', () => {
  render(<AgentTag agent="copilot" />);

  const tag = screen.getByText('GitHub Copilot');

  const attribute = tag.getAttribute('data-agent');
  expect(attribute).toBe('copilot');
  const titleAttribute = tag.getAttribute('title');
  expect(titleAttribute).toBe('GitHub Copilot');
});
