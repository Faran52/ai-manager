import * as stylex from '@stylexjs/stylex';

import { type AgentId, agentOption } from '@config/agents';
import { textSizes } from '@styles/tokens.stylex';

import { initialsOf } from '@utils/initialsUtils';

import type { FC } from 'react';

export interface AgentMarkProps {
  readonly agent: AgentId;
}

const styles = stylex.create({
  mark: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '9999px',
    width: '2rem',
    height: '2rem',
    fontSize: textSizes.figure,
    fontWeight: 600,
  },
});

// The circle a session carries wherever it appears: its agent's initials on the
// agent's own hue, keyed on `[data-agent]` in AgentPalette.css.
export const AgentMark: FC<AgentMarkProps> = ({ agent }) => {
  return (
    <span
      data-agent={agent}
      data-agent-mark
      {...stylex.props(styles.mark)}
    >
      {initialsOf(agentOption(agent).label)}
    </span>
  );
};
