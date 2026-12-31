import { render, screen } from '@testing-library/react';

import { changedRows } from '@mocks/diffFixtures';

import { ToolInputBody } from './ToolInputBody';

import type { ToolCall } from '@services/history/historyService';
import type { ComponentProps } from 'react';

const call = (input: ToolCall['input']): ToolCall => {
  const toolCall: ToolCall = {
    id: input.kind,
    name: input.kind,
    input,
  };
  return toolCall;
};

test('renders each supported tool input family', () => {
  const inputs: readonly ToolCall['input'][] = [
    {
      kind: 'bash',
      command: 'ls',
    },
    {
      kind: 'todo-write',
      todos: [{
        content: 'ship',
        status: 'pending',
      }],
    },
    {
      kind: 'file-read',
      path: '/a.ts',
    },
    {
      kind: 'search-files',
      tool: 'grep',
      pattern: 'todo',
      searchPath: '/src',
    },
    {
      kind: 'web-search',
      query: 'query',
    },
    {
      kind: 'web-fetch',
      url: 'https://example.com',
    },
    {
      kind: 'task',
      agentType: 'worker',
      description: 'inspect',
      prompt: 'go',
    },
    {
      kind: 'generic',
      title: 'generic',
      rows: [{
        label: 'key',
        value: 'value',
      }],
    },
  ];

  for (const input of inputs) {
    const { unmount } = render(<ToolInputBody call={call(input)} />);

    const childNodes = document.body.hasChildNodes();
    expect(childNodes).toBe(true);
    unmount();
  }

  render(
    <ToolInputBody
      call={call({
        kind: 'file-edit',
        path: '/a',
        oldString: '',
        newString: '',
        replaceAll: false,
      })}
    />,
  );

  const aText = screen.queryByText('/a');
  expect(aText).toBeNull();
});

test('shows the change a file tool asked for', () => {
  render(
    <ToolInputBody
      call={call({
        kind: 'file-write',
        path: '/repo/new.ts',
        content: 'written',
      })}
    />,
  );

  const rows = changedRows();
  expect(rows).toContain('+written');
});

test('leaves the asked-for change out once the agent recorded what it applied', () => {
  render(
    <ToolInputBody
      changeRecorded
      call={call({
        kind: 'file-write',
        path: '/repo/new.ts',
        content: 'written',
      })}
    />,
  );

  const rows = changedRows();
  expect(rows).not.toContain('+written');
});

test('renders an mcp call through its server identity', () => {
  const secondCall: ComponentProps<typeof ToolInputBody>['call'] = {
    id: 'm1',
    name: 'mcp__linear__search',
    input: {
      kind: 'generic',
      title: 'search',
      rows: [{
        label: 'query',
        value: 'open bugs',
      }],
    },
  };

  render(
    <ToolInputBody
      call={secondCall}
    />,
  );

  const linearText = screen.getByText('linear');
  expect(linearText).toBeDefined();
  const searchText = screen.getByText('search');
  expect(searchText).toBeDefined();
});
