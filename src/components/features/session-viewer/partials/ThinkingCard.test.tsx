import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { ThinkingCard } from './ThinkingCard';

describe('ThinkingCard', () => {
  test('reveals the reasoning on toggle', async () => {
    render(<ThinkingCard thinking="secret reasoning" />);

    const trigger = screen.getByRole('button', { name: /thinking/i });

    const attribute = trigger.getAttribute('aria-expanded');
    expect(attribute).toBe('false');
    const secretReasoningText = screen.queryByText('secret reasoning');
    expect(secretReasoningText).toBeNull();

    await userEvent.click(trigger);

    const ariaExpandedAttribute = trigger.getAttribute('aria-expanded');
    expect(ariaExpandedAttribute).toBe('true');
    const secondSecretReasoningText = screen.getByText('secret reasoning');
    expect(secondSecretReasoningText).toBeDefined();
  });

  test('renders the reasoning as markdown', async () => {
    render(<ThinkingCard thinking={'**Planning the change**\n\nweigh the options'} />);

    await userEvent.click(screen.getByRole('button', { name: /thinking/i }));

    expect(screen.getByText('Planning the change').tagName).toBe('STRONG');
  });
});
