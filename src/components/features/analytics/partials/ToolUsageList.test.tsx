import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { render } from '@mocks/render';

import { ToolUsageList } from './ToolUsageList';

test('scales bars against the most used tool and stops at five', () => {
  const tools = [
    10,
    5,
    4,
    3,
    2,
    1,
  ]
    .map((count) => {
      const entry = {
        tool: `tool-${String(count)}`,
        count,
      };
      return entry;
    });

  render(
    <ToolUsageList
      tools={tools}
    />,
  );

  const fills = [...document.querySelectorAll<HTMLElement>('[data-bar-fill]')]
    .map((bar) => {
      return bar.dataset.barFill;
    });

  expect(fills).toEqual([
    '100',
    '50',
    '40',
    '30',
    '20',
  ]);

  const toolText = screen.queryByText('tool-1');
  expect(toolText).toBeNull();
});

test('explains itself when empty', () => {
  render(<ToolUsageList tools={[]} />);

  const nothingRecordedYetText = screen.getByText('Nothing recorded yet.');
  expect(nothingRecordedYetText).toBeDefined();
});
