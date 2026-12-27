import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { SummaryDivider } from './SummaryDivider';

describe('SummaryDivider', () => {
  test('shows the summary text', () => {
    render(<SummaryDivider text="A recap" />);

    const aRecapText = screen.getByText('A recap');
    expect(aRecapText).toBeDefined();
    const aRecapSeparator = screen.getByRole('separator', { name: 'A recap' });
    expect(aRecapSeparator).toBeDefined();
  });
});
