import { type AgentId, agentOption } from '@config/agents';

import type { FC } from 'react';

export interface AgentTagProps {
  readonly agent: AgentId;
}

export const AgentTag: FC<AgentTagProps> = ({ agent }) => {
  const { label } = agentOption(agent);

  return (
    <span
      className="agent-tag"
      data-agent={agent}
      title={label}
    >
      {label}
    </span>
  );
};
