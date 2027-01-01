import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ScreenReaderText } from './ScreenReaderText';

test('stays readable, and announces itself only when given the role', () => {
  const { rerender } = render(<ScreenReaderText>Copied</ScreenReaderText>);

  const plain = screen.getByText('Copied');
  expect(plain).toBeDefined();
  const silent = screen.queryByRole('status');
  expect(silent).toBeNull();

  rerender(<ScreenReaderText role="status">Copied</ScreenReaderText>);

  const announced = screen.getByRole('status');
  expect(announced.textContent).toBe('Copied');
});
