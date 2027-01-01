import { useTranslation } from 'react-i18next';

import { Alert, Spinner } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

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

const styles = stylex.create({
  files: {
    flexBasis: '0%',
    flexGrow: 1,
    overflowY: 'auto',
    minHeight: 0,
    paddingBottom: '0.5rem',
  },
  loading: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '1rem',
  },
  empty: {
    padding: '0.5rem',
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
});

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
    <div {...stylex.props(styles.files)} data-chat-files>
      {status === 'loading' && (
        <div {...stylex.props(styles.loading)} data-edits-loading>
          <Spinner size="sm" label={t('loading', { ns: 'common' })} />
        </div>
      )}

      {status === 'error' && (
        <Alert tone="error">{error}</Alert>
      )}

      {status === 'ready' && files.length === 0 && (
        <p {...stylex.props(styles.empty)}>{t('noFileEdits')}</p>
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
