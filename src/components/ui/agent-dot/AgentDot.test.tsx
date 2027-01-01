import { render } from '@testing-library/react';
import { expect, test } from 'vitest';

import { AgentDot } from './AgentDot';

test('names its agent for the palette, and stays out of what a screen reader hears', () => {
  const { container } = render(<AgentDot agent="codex" />);

  const dot = container.querySelector('[data-provider-dot][data-agent="codex"]');
  const hidden = dot?.getAttribute('aria-hidden');
  expect(hidden).toBe('true');
});
