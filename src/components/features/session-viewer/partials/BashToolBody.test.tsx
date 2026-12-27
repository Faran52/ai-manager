import { render, screen } from '@testing-library/react';

import { BashToolBody } from './BashToolBody';

test('renders a command with an optional description', () => {
  const { rerender } = render(<BashToolBody command="pnpm check" description="Verify" />);

  const verifyText = screen.getByText('Verify');
  expect(verifyText).toBeDefined();
  const pnpmCheckText = screen.getByText('pnpm check');
  expect(pnpmCheckText).toBeDefined();

  rerender(<BashToolBody command="pnpm test" />);
  const secondVerifyText = screen.queryByText('Verify');
  expect(secondVerifyText).toBeNull();
});

test('draws nothing for a call with no command or description of its own', () => {
  const { container } = render(<BashToolBody command="" />);

  expect(container.firstChild).toBeNull();
});
