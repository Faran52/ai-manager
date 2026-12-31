import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { ToolRun } from './ToolRun';

import type { ToolCall } from '@services/history/historyService';
import type { ComponentProps } from 'react';

const bash = (id: string): ToolCall => {
  const toolCall: ToolCall = {
    id,
    name: 'Bash',
    input: {
      kind: 'bash',
      command: `echo ${id}`,
    },
  };
  return toolCall;
};

test('sums a run up in one line that opens to each call', async () => {
  const calls: ComponentProps<typeof ToolRun>['calls'] = [
    bash('a'),
    bash('b'),
    {
      id: 'c',
      name: 'Read',
      input: {
        kind: 'file-read',
        path: '/p/notes.md',
        offset: undefined,
        limit: undefined,
      },
    },
  ];

  render(
    <ToolRun
      calls={calls}
      outcomeFor={(toolUseId) => {
        const outcome = {
          toolUseId,
          status: 'ok',
          images: [],
          text: undefined,
        } as const;
        return outcome;
      }}
    />,
  );

  const bashReadText = screen.getByText('Ran 2 commands, read 1 file');
  expect(bashReadText).toBeDefined();
  const echoAText = screen.queryByText('echo a');
  expect(echoAText).toBeNull();

  await userEvent.click(screen.getByRole('button', { name: /ran 2 commands/iu }));

  const secondEchoAText = screen.getByText('echo a');
  expect(secondEchoAText).toBeDefined();
  const toolCards = document.querySelectorAll('[data-tool-card]');
  expect(toolCards).toHaveLength(3);
  const statusBadge = document.querySelector('[data-status-badge]');
  expect(statusBadge).toBeNull();
});
