import { render, screen } from '@testing-library/react';

import { McpToolBody } from './McpToolBody';

import type { ToolCall } from '@services/history/historyService';
import type { ComponentProps } from 'react';

const genericCall: ToolCall = {
  id: 'c1',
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

const identity = {
  server: 'linear',
  tool: 'search',
};

test('names the server and tool and lists generic input rows', () => {
  render(<McpToolBody call={genericCall} identity={identity} />);

  const linearText = screen.getByText('linear');
  expect(linearText).toBeDefined();
  const searchText = screen.getByText('search');
  expect(searchText).toBeDefined();
  expect(linearText.title).toBe('linear');
  expect(searchText.title).toBe('search');
  const openBugsText = screen.getByText('open bugs');
  expect(openBugsText).toBeDefined();
});

test('omits rows for input the parser already typed', () => {
  const call: ComponentProps<typeof McpToolBody>['call'] = {
    id: 'c2',
    name: 'mcp__linear__run',
    input: {
      kind: 'bash',
      command: 'ls',
    },
  };

  render(
    <McpToolBody
      call={call}
      identity={identity}
    />,
  );

  const lsText = screen.queryByText('ls');
  expect(lsText).toBeNull();
});
