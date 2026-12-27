import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ReportSection } from './ReportSection';

test('heads its content with the section name and what it counts', () => {
  render(
    <ReportSection title="Cost" aside="tokens" index={1}>
      <p>panel</p>
    </ReportSection>,
  );

  expect(screen.getByRole('heading', { name: 'Cost' })).toBeDefined();
  expect(screen.getByText('tokens')).toBeDefined();
  expect(screen.getByText('panel')).toBeDefined();
});
