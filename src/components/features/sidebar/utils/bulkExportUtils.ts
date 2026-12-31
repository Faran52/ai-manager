import { entriesToMarkdown } from '@services/export/exportService';
import { sessionLabel, type SessionSummary } from '@services/history/historyService';

import { readWholeSession } from '../../history-data';

export interface BulkExport {
  readonly markdown: string;
  // Sessions whose transcript could not be read, so the file says what is missing.
  readonly failed: number;
}

export const exportSessions = async (
  sessions: readonly SessionSummary[],
  projectLabel: string,
  exportedAtMs: number,
): Promise<BulkExport> => {
  const documents: string[] = [];
  let failed = 0;

  for (const session of sessions) {
    try {
      const entries = await readWholeSession({
        agent: session.agent,
        filePath: session.filePath,
      });

      documents.push(entriesToMarkdown({
        project: projectLabel,
        title: sessionLabel(session),
        exportedAtMs,
      }, entries));
    }
    catch {
      failed += 1;
    }
  }

  const bulkExport: BulkExport = {
    markdown: documents.join('\n\n---\n\n'),
    failed,
  };
  return bulkExport;
};
