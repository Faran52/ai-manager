import { mcpToolIdentity } from './mcpToolUtils';

import type { ToolCall } from '@services/history/historyService';

const call = (name: string, serverName?: string): ToolCall => {
  const toolCall: ToolCall = {
    id: 'c1',
    name,
    ...(serverName == null ? {} : { serverName }),
    input: {
      kind: 'generic',
      title: name,
      rows: [],
    },
  };
  return toolCall;
};

test('prefers a declared server name over the prefixed tool name', () => {
  const searchMcpToolIdentity = mcpToolIdentity(call('search', 'linear'));

  expect(searchMcpToolIdentity).toEqual({
    server: 'linear',
    tool: 'search',
  });
});

test('splits a prefixed name and ignores an unprefixed one', () => {
  const mcpLinearMcpToolIdentity = mcpToolIdentity(call('mcp__linear__list__issues'));

  expect(mcpLinearMcpToolIdentity).toEqual({
    server: 'linear',
    tool: 'list__issues',
  });

  const bashMcpToolIdentity = mcpToolIdentity(call('Bash'));
  expect(bashMcpToolIdentity).toBeUndefined();
});

test('falls back to the whole name when the prefix carries no tool', () => {
  const mcpLinearMcpToolIdentity = mcpToolIdentity(call('mcp__linear'));

  expect(mcpLinearMcpToolIdentity).toEqual({
    server: 'linear',
    tool: 'mcp__linear',
  });
});
