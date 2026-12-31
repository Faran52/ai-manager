import { useTranslation } from 'react-i18next';

import { useToast } from '@burni-ui/react';

import { saveTextFile } from '@utils/browserFilesUtils';

import { useMutationRunner } from '@ui/index';

import { exportSessions } from '../utils/bulkExportUtils';

import type { SessionSummary } from '@services/history/historyService';

export interface BulkActions {
  readonly busy: boolean;
  readonly exportSelected: () => void;
}

export const useBulkActions = (
  selectedSessions: readonly SessionSummary[],
  scopeName: string | undefined,
): BulkActions => {
  const { t } = useTranslation('sidebar');
  const { push: pushToast } = useToast();
  const mutation = useMutationRunner((message) => {
    pushToast({
      text: message,
      tone: 'error',
    });
  });

  const exportSelected = (): void => {
    void mutation
      .run(async () => {
        const result = await exportSessions(selectedSessions, scopeName ?? '', Date.now());

        if (result.markdown.length > 0) {
          saveTextFile(`${scopeName ?? 'sessions'}.md`, result.markdown, 'text/markdown');
        }

        if (result.failed > 0) {
          pushToast({
            text: t('bulkExportFailed'),
            tone: 'error',
          });
        }
      });
  };

  const bulkActions: BulkActions = {
    busy: mutation.busy,
    exportSelected,
  };
  return bulkActions;
};
