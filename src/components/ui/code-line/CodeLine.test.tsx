import { render, screen } from '@testing-library/react';

import { CodeLine } from './CodeLine';

test('renders preformatted tool text', () => {
  render(<CodeLine text={'first\nsecond'} />);

  const firstText = screen.getByText(/first/u);
  expect(firstText).toBeDefined();
  const codeLine = document.querySelector('[data-code-line]');
  expect(codeLine).not.toBeNull();
});
