import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ToolUsageList } from './ToolUsageList';

test('scales bars against the most used tool and stops at five', () => {
  render(
    <ToolUsageList
      tools={[10, 5, 4, 3, 2, 1].map((count) => {
        return {
          tool: `tool-${String(count)}`,
          count,
        };
      })}
    />,
  );

  const fills = [...document.querySelectorAll<HTMLElement>('[data-bar-fill]')].map((bar) => {
    return bar.dataset.barFill;
  });

  expect(fills).toEqual(['100', '50', '40', '30', '20']);
  expect(screen.queryByText('tool-1')).toBeNull();
});

test('explains itself when empty', () => {
  render(<ToolUsageList tools={[]} />);

  expect(screen.getByText('Nothing recorded yet.')).toBeDefined();
});
