import { useTranslation } from 'react-i18next';

import { AlertDialog } from '@burni-ui/react';

import { agentBadgeLabel } from '@config/agents';

import { sessionLabel, type SessionSummary } from '@services/history/historyService';
import { singleLine } from '@utils/formatUtils';

import { useLastPresent, WarningIcon } from '@ui/index';

import { RECENT_MS } from '../constants';
import { buildSessionThreads } from '../utils/sessionThreadUtils';

import type { FC } from 'react';

export interface ConfirmDeleteDialogProps {
  readonly sessions: readonly SessionSummary[];
  readonly nowMs: number;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (sessions: readonly SessionSummary[]) => void;
}

const LISTED = 4;

const MAX_TITLE = 80;

const titleOf = (session: SessionSummary): string => {
  const label = sessionLabel(session);

  return singleLine(label, MAX_TITLE);
};

export const ConfirmDeleteDialog: FC<ConfirmDeleteDialogProps> = ({
  sessions,
  nowMs,
  busy,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation('sidebar');
  const open = sessions.length > 0;
  const target = useLastPresent(open ? sessions : null) ?? sessions;
  const threads = buildSessionThreads(target, 'newest');
  const recent = threads
    .find((thread) => {
      return nowMs - thread.lastTimestampMs < RECENT_MS;
    });

  return (
    <AlertDialog
      open={open}
      title={t('deleteChatsConfirm', { count: threads.length })}
      description={t('deleteIsFinal')}
      cancelLabel={t('cancel', { ns: 'common' })}
      intent="destructive"
      confirmLabel={threads.length === 1 ? t('delete', { ns: 'common' }) : t('deleteCount', { count: threads.length })}
      busyLabel={t('deleting')}
      busy={busy}
      onClose={onClose}
      onConfirm={() => {
        if (open) {
          onConfirm(target);
        }
      }}
    >
      <ul className="grid grid-cols-1 gap-1.5 text-ui">
        {threads
          .slice(0, LISTED)
          .map(({ key, head }) => {
            return (
              <li key={key} className="flex items-center gap-2">
                <span
                  className="agent-dot size-1.5 shrink-0 rounded-full"
                  data-agent={head.agent}
                  aria-hidden="true"
                />
                <span
                  dir="auto"
                  className="
                    min-w-0 flex-1 truncate foreign-line text-foreground
                  "
                >
                  {titleOf(head)}
                </span>
                <span className="shrink-0 text-body text-muted-foreground">
                  {agentBadgeLabel(head.agent, head.profile)}
                </span>
              </li>
            );
          })}
        {threads.length > LISTED && (
          <li className="text-body text-muted-foreground">
            {t('andMore', { count: threads.length - LISTED })}
          </li>
        )}
      </ul>
      {recent != null && (
        <p className="mt-3 flex items-start gap-2 text-body text-warn">
          <WarningIcon className="mt-0.5 size-3.5 shrink-0" />
          {t('deleteWhileRunning', { title: titleOf(recent.head) })}
        </p>
      )}
    </AlertDialog>
  );
};
