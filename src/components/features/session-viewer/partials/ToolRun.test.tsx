import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { ToolRun } from './ToolRun';

import type { ToolCall } from '@services/history/historyService';

const bash = (id: string): ToolCall => {
  return {
    id,
    name: 'Bash',
    input: {
      kind: 'bash',
      command: `echo ${id}`,
    },
  };
};

test('sums a run up in one line that opens to each call', async () => {
  render(
    <ToolRun
      calls={[bash('a'), bash('b'), {
        id: 'c',
        name: 'Read',
        input: {
          kind: 'file-read',
          path: '/p/notes.md',
          offset: undefined,
          limit: undefined,
        },
      }]}
      outcomeFor={(toolUseId) => {
        return {
          toolUseId,
          status: 'ok',
          images: [],
          text: undefined,
        };
      }}
    />,
  );

  expect(screen.getByText('2 Bash, 1 Read')).toBeDefined();
  expect(screen.queryByText('echo a')).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: /3 tool calls/u }));

  expect(screen.getByText('echo a')).toBeDefined();
  expect(document.querySelectorAll('[data-tool-card]')).toHaveLength(3);
  expect(document.querySelector('[data-status-badge]')).toBeNull();
});
