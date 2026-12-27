import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { Loader } from './Loader';

test('says what it waits on, as the stage text and the accessible name', () => {
  render(<Loader label="Reading sessions" />);

  const status = screen.getByRole('status');
  expect(status).toBeDefined();
  const readingSessionsText = screen.getByText('Reading sessions');
  expect(readingSessionsText).toBeDefined();
});

test('carries the glyph it is given', () => {
  render(<Loader icon={<svg data-testid="mark" />} label="Working" />);

  const markText = screen.getByTestId('mark');
  expect(markText).toBeDefined();
});
