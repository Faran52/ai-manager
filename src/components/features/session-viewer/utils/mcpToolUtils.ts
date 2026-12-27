import type { ToolCall } from '@services/history/historyService';

export interface McpToolIdentity {
  readonly server: string;
  readonly tool: string;
}

const MCP_PREFIX = 'mcp__';

export const mcpToolIdentity = (call: ToolCall): McpToolIdentity | undefined => {
  if (call.serverName != null) {
    const toolIdentity: McpToolIdentity | undefined = {
      server: call.serverName,
      tool: call.name,
    };
    return toolIdentity;
  }

  if (!call.name.startsWith(MCP_PREFIX)) {
    return undefined;
  }

  const suffix = call.name.slice(MCP_PREFIX.length);
  const separator = suffix.indexOf('__');

  if (separator < 0) {
    const toolIdentity: McpToolIdentity | undefined = {
      server: suffix,
      tool: call.name,
    };
    return toolIdentity;
  }

  const identity: McpToolIdentity | undefined = {
    server: suffix.slice(0, separator),
    tool: suffix.slice(separator + 2),
  };
  return identity;
};
