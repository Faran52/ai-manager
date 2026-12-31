import { agentOption } from '@config/agents';

import { shellQuote } from './shellQuoteUtils';

import type { SessionSummary } from '@services/history/historyService';

// What to paste in a terminal to carry a chat on, for an agent that can.
export const resumeCommandOf = (session: SessionSummary): string | undefined => {
  const { resumeCommand } = agentOption(session.agent);

  if (resumeCommand == null) {
    return undefined;
  }

  const resume = `${resumeCommand} ${shellQuote(session.actualSessionId)}`;

  return session.cwd == null ? resume : `cd ${shellQuote(session.cwd)} && ${resume}`;
};
