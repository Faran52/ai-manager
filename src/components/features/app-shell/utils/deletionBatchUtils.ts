import { partition } from 'es-toolkit';

import type { AgentId } from '@config/agents';
import type { SessionSummary } from '@services/history/historyService';

// A chat of these can be another's parent or fork, so the agent has to judge a selection whole.
const LINKED_AGENTS: ReadonlySet<AgentId> = new Set<AgentId>(['codex', 'cursor']);

// The requests one selection goes out in: a chat on its own, so one that stays does not stop the rest.
export const deletionBatchesOf = (sessions: readonly SessionSummary[]): readonly (readonly SessionSummary[])[] => {
  const [linked, single] = partition(sessions, (session) => {
    return LINKED_AGENTS.has(session.agent);
  });
  const byAgent = Map.groupBy(linked, (session) => {
    return session.agent;
  });
  const alone = single
    .map((session) => {
      const batch = [session];
      return batch;
    });

  const batches = [...byAgent.values(), ...alone];
  return batches;
};
