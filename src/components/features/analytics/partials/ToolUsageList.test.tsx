import {
  render,
  screen,
} from '@testing-library/react';
import { expect, test } from 'vitest';

import { ToolUsageList } from './ToolUsageList';

test('lists the most used tools and stops at five', () => {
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

  const list = screen.getByRole('list', { name: 'Tools' });
  const names = [...list.children]
    .map((row) => {
      return row.firstElementChild?.textContent;
    });

  expect(names).toEqual([
    'tool-10',
    'tool-5',
    'tool-4',
    'tool-3',
    'tool-2',
  ]);

  const toolText = screen.queryByText('tool-1');
  expect(toolText).toBeNull();
});

test('explains itself when empty', () => {
  render(<ToolUsageList tools={[]} />);

  const nothingRecordedYetText = screen.getByText('Nothing recorded yet.');
  expect(nothingRecordedYetText).toBeDefined();
});
