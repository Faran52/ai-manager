import { render, screen } from '@testing-library/react';
import {
  describe,
  expect,
  test,
} from 'vitest';

import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  test('shows title always and hint only when present', () => {
    const { rerender } = render(<EmptyState icon={<i>x</i>} title="Nothing here" />);

    const nothingHereText = screen.getByText('Nothing here');
    expect(nothingHereText).toBeDefined();
    const aHintText = screen.queryByText('A hint');
    expect(aHintText).toBeNull();

    rerender(
      <EmptyState
        icon={<i>x</i>}
        title="Nothing here"
        hint="A hint"
      />,
    );

    const secondAHintText = screen.getByText('A hint');
    expect(secondAHintText).toBeDefined();
  });
});
