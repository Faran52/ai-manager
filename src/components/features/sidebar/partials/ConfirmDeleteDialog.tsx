import { useTranslation } from 'react-i18next';

import { AlertDialog } from '@burni-ui/react';
import { TriangleAlert } from 'lucide-react';

import { singleLine } from '@utils/formatUtils';

import { useLastPresent } from '@ui/index';

import type { SessionSummary } from '@services/history/historyService';
import type { FC } from 'react';

export interface ConfirmDeleteDialogProps {
  readonly sessions: readonly SessionSummary[];
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (sessions: readonly SessionSummary[]) => void;
}

const MAX_TITLE = 80;

export const ConfirmDeleteDialog: FC<ConfirmDeleteDialogProps> = ({
  sessions,
  busy,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation('sidebar');
  const open = sessions.length > 0;
  const target = useLastPresent(open ? sessions : null);
  const first = target?.[0];
  const count = target?.length ?? 0;
  const title = first == null
    ? ''
    : singleLine(first.title ?? first.summary ?? first.preview ?? first.actualSessionId, MAX_TITLE);

  return (
    <AlertDialog
      open={open}
      title={count === 1 ? t('deleteSessionConfirm') : `Delete ${String(count)} sessions permanently?`}
      description={count === 1
        ? `“${title}” will be permanently deleted.`
        : `${String(count)} selected sessions will be permanently deleted.`}
      cancelLabel={t('cancel', { ns: 'common' })}
      intent="destructive"
      confirmLabel={count === 1 ? t('deletePermanently', { ns: 'common' }) : `Delete ${String(count)} permanently`}
      busyLabel="Deleting…"
      busy={busy}
      onClose={onClose}
      onConfirm={() => {
        if (target != null) {
          onConfirm(target);
        }
      }}
    >
      <p className="
        flex items-center gap-1.5 text-sm font-medium text-destructive
      "
      >
        <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
        {t('cannotBeUndone')}
      </p>
    </AlertDialog>
  );
};
