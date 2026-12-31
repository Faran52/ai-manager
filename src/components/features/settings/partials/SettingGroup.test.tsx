import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { SettingGroup } from './SettingGroup';

test('is a region named by its heading, holding its rows', () => {
  render(<SettingGroup title="Reading">rows</SettingGroup>);

  const region = screen.getByRole('region', { name: 'Reading' });

  expect(region.textContent).toBe('Readingrows');
});
