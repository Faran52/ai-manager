import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { Panel } from './Panel';

test('heads the surface with its title, as a heading', () => {
  render(<Panel title="Usage"><p>Body</p></Panel>);

  const usageHeading = screen.getByRole('heading', { name: 'Usage' });
  expect(usageHeading).toBeDefined();
  const bodyText = screen.getByText('Body');
  expect(bodyText).toBeDefined();
});

test('draws an untitled surface with no empty heading in it', () => {
  render(<Panel><p>Body</p></Panel>);

  const bodyText = screen.getByText('Body');
  expect(bodyText).toBeDefined();
  const heading = screen.queryByRole('heading');
  expect(heading).toBeNull();
});
