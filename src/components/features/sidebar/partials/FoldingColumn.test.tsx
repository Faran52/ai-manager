import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { FoldingColumn } from './FoldingColumn';

test('shows its content while open and its strip once folded', () => {
  const { rerender } = render(
    <FoldingColumn
      open
      width={260}
      className="bg-sidebar"
      strip={<span>strip</span>}
    >
      <span>content</span>
    </FoldingColumn>,
  );

  const contentText = screen.getByText('content');
  expect(contentText).toBeDefined();
  const stripText = screen.queryByText('strip');
  expect(stripText).toBeNull();

  rerender(
    <FoldingColumn
      open={false}
      width={260}
      className="bg-sidebar"
      strip={<span>strip</span>}
    >
      <span>content</span>
    </FoldingColumn>,
  );

  const secondStripText = screen.getByText('strip');
  expect(secondStripText).toBeDefined();
});
