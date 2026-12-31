import { useTranslation } from 'react-i18next';

import { Alert, Spinner } from '@burni-ui/react';

import { EditedFileList } from './EditedFileList';

import type { EditedFile, FileEdit } from '@services/edits/editsService';
import type { FC } from 'react';
import type { AsyncStatus } from '../../history-data';

export interface ChatFilesProps {
  readonly files: readonly EditedFile[];
  readonly projectPath: string | undefined;
  readonly nowMs: number;
  readonly onOpenEdit?: ((edit: FileEdit) => void)
    | undefined;
  // A scan still running must not read as a session that changed nothing.
  readonly status: AsyncStatus;
  readonly error?: string | undefined;
}

// The edits sit beside the conversation that made them. Swapping the transcript
// out for them, which the tab strip did, breaks the one relationship worth showing.
export const ChatFiles: FC<ChatFilesProps> = ({
  files,
  projectPath,
  nowMs,
  onOpenEdit,
  status,
  error,
}) => {
  const { t } = useTranslation('session');

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-2" data-chat-files>
      {status === 'loading' && (
        <div className="flex justify-center py-4" data-edits-loading>
          <Spinner size="sm" label={t('loading', { ns: 'common' })} />
        </div>
      )}

      {status === 'error' && (
        <Alert tone="error">{error}</Alert>
      )}

      {status === 'ready' && files.length === 0 && (
        <p className="p-2 text-body text-muted-foreground">{t('noFileEdits')}</p>
      )}

      {files.length > 0 && (
        <EditedFileList
          files={files}
          projectPath={projectPath}
          nowMs={nowMs}
          onOpenEdit={onOpenEdit}
        />
      )}
    </div>
  );
};
