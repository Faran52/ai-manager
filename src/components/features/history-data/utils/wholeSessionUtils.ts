import { fetchMessages } from '@lib/apis/apiClient';

import type { AgentId } from '@config/agents';
import type { HistoryEntry } from '@services/history/historyService';

export interface WholeSessionRequest {
  readonly agent: AgentId;
  readonly filePath: string;
  readonly includeSidechain?: boolean | undefined;
}

const PAGE_SIZE = 400;

export const readWholeSession = async (request: WholeSessionRequest): Promise<readonly HistoryEntry[]> => {
  const collected: HistoryEntry[] = [];
  let offset = 0;
  let more = true;

  while (more) {
    const page = await fetchMessages({
      ...request,
      offset,
      limit: PAGE_SIZE,
    });

    collected.push(...page.entries);
    // A page that does not move on would be read for ever.
    more = page.hasMore && page.nextOffset > offset;
    offset = page.nextOffset;
  }

  return collected;
};
