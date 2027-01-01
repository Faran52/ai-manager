import { render, screen } from '@testing-library/react';
import {
  expect,
  test,
  vi,
} from 'vitest';

import { PROJECTS_WIDTH } from '../hooks/usePaneLayout';

import { ColumnGap } from './ColumnGap';

test('is a drag handle while the column is open and a spacer once folded', () => {
  const onResize = vi.fn();
  const { container, rerender } = render(
    <ColumnGap
      resizable
      label="Resize"
      value={260}
      range={PROJECTS_WIDTH}
      onResize={onResize}
    />,
  );

  const resizeSlider = screen.getByRole('separator', { name: 'Resize' });
  expect(resizeSlider).toBeDefined();

  rerender(
    <ColumnGap
      resizable={false}
      label="Resize"
      value={260}
      range={PROJECTS_WIDTH}
      onResize={onResize}
    />,
  );

  const slider = screen.queryByRole('separator');
  expect(slider).toBeNull();
  const spacer = container.querySelector('[data-column-spacer]');
  expect(spacer).not.toBeNull();
});
