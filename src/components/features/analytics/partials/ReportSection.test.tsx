import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ReportSection } from './ReportSection';

test('heads its content with the section name and what it counts', () => {
  render(
    <ReportSection
      title="Cost"
      aside="tokens"
      index={1}
    >
      <p>panel</p>
    </ReportSection>,
  );

  const costHeading = screen.getByRole('heading', { name: 'Cost' });
  expect(costHeading).toBeDefined();
  const tokensText = screen.getByText('tokens');
  expect(tokensText).toBeDefined();
  const panelText = screen.getByText('panel');
  expect(panelText).toBeDefined();
});
