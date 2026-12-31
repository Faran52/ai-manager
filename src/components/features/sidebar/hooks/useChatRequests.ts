import { useState } from 'react';

import type { SessionSummary } from '@services/history/historyService';

// Which chats a dialog is asking about. Held above the sidebar, because the open chat asks too.
export interface ChatRequests {
  readonly renaming: SessionSummary | null;
  readonly deleting: readonly SessionSummary[];
  readonly onRename: (session: SessionSummary | null) => void;
  readonly onDelete: (sessions: readonly SessionSummary[]) => void;
}

export const useChatRequests = (): ChatRequests => {
  const [renaming, setRenaming] = useState<SessionSummary | null>(null);
  const [deleting, setDeleting] = useState<readonly SessionSummary[]>([]);

  const requests: ChatRequests = {
    renaming,
    deleting,
    onRename: setRenaming,
    onDelete: setDeleting,
  };
  return requests;
};
