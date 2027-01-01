import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { PluginIcon } from '@ui/index';

import { inputRows } from '../utils/toolInputUtils';

import { CardStack } from './CardStack';
import { IconTile } from './IconTile';
import { RowsList } from './RowsList';

import type { ToolCall } from '@services/history/historyService';
import type { FC } from 'react';
import type { McpToolIdentity } from '../utils/mcpToolUtils';

export interface McpToolBodyProps {
  readonly call: ToolCall;
  readonly identity: McpToolIdentity;
}

const styles = stylex.create({
  identity: {
    gap: '0.5rem',
    alignItems: 'center',
    display: 'flex',
    fontSize: textSizes.body,
    minWidth: 0,
  },
  icon: {
    height: '0.875rem',
    width: '0.875rem',
  },
  name: {
    overflow: 'hidden',
    fontFamily: fonts.mono,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  server: {
    color: colors.mutedForeground,
  },
  separator: {
    color: colors.border,
  },
  tool: {
    color: colors.foreground,
    fontWeight: 500,
  },
});

export const McpToolBody: FC<McpToolBodyProps> = ({ call, identity }) => {
  const rows = call.input.kind === 'generic' ? inputRows(call.input) : [];

  return (
    <div data-mcp-tool-body>
      <CardStack>
        <div {...stylex.props(styles.identity)}>
          <IconTile size="small">
            <PluginIcon {...stylex.props(styles.icon)} />
          </IconTile>
          <span title={identity.server} {...stylex.props(styles.name, styles.server)}>{identity.server}</span>
          <span {...stylex.props(styles.separator)}>/</span>
          <span title={identity.tool} {...stylex.props(styles.name, styles.tool)}>{identity.tool}</span>
        </div>
        {rows.length > 0 && <RowsList rows={rows} />}
      </CardStack>
    </div>
  );
};
