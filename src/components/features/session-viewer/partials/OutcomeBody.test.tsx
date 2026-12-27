import { render, screen } from '@testing-library/react';

import { OutcomeBody } from './OutcomeBody';

import type { ToolOutcome } from '@services/history/historyService';
import type { ComponentProps } from 'react';

test('renders outcome text, errors and images while allowing an empty result', () => {
  const outcome: ComponentProps<typeof OutcomeBody>['outcome'] = {
    toolUseId: 't',
    status: 'error',
    text: 'the stdout body',
    stderr: 'failure',
    images: [{ url: 'https://example.com/image.png' }],
  };
  const { rerender } = render(
    <OutcomeBody outcome={outcome} />,
  );

  const theStdoutBodyText = screen.getByText('the stdout body');
  expect(theStdoutBodyText).toBeDefined();
  const failureText = screen.getByText('failure');
  expect(failureText).toBeDefined();
  const img = screen.getByRole('img');
  expect(img).toBeDefined();

  const secondOutcome: ComponentProps<typeof OutcomeBody>['outcome'] = {
    toolUseId: 't',
    status: 'ok',
    images: [],
  };

  rerender(
    <OutcomeBody outcome={secondOutcome} />,
  );

  expect(document.body.textContent).toBe('');
});

test('labels the output by the tool family that produced it', () => {
  const outcome: ToolOutcome = {
    toolUseId: 't',
    status: 'ok',
    text: 'body https://example.com/a',
    images: [],
  };

  const { rerender } = render(<OutcomeBody outcome={outcome} kind="mcp" />);

  const link = screen.queryByRole('link');
  expect(link).toBeNull();

  rerender(<OutcomeBody outcome={outcome} kind="web-search" />);
  const linkLink = screen.getByRole('link');
  expect(linkLink).toBeDefined();

  rerender(<OutcomeBody outcome={outcome} kind="web-fetch" />);
  const secondLink = screen.getByRole('link');
  expect(secondLink).toBeDefined();
});
