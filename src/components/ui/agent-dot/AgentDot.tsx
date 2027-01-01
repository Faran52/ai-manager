import * as stylex from '@stylexjs/stylex';

import type { AgentId } from '@config/agents';
import type { FC } from 'react';

export interface AgentDotProps {
  readonly agent: AgentId;
}

const styles = stylex.create({
  dot: {
    flexShrink: 0,
    borderRadius: '9999px',
    width: '0.375rem',
    height: '0.375rem',
    backgroundColor: 'currentColor',
  },
});

export const AgentDot: FC<AgentDotProps> = ({ agent }) => {
  return (
    <span
      aria-hidden
      data-agent={agent}
      data-provider-dot
      {...stylex.props(styles.dot)}
    />
  );
};
