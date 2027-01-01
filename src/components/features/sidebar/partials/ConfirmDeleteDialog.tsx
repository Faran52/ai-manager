import { useTranslation } from 'react-i18next';

import { AlertDialog } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel } from '@config/agents';
import { colors, textSizes } from '@styles/tokens.stylex';

import { sessionLabel, type SessionSummary } from '@services/history/historyService';
import { singleLine } from '@utils/formatUtils';

import { AgentDot, useLastPresent } from '@ui/index';

import { RECENT_MS } from '../constants';
import { buildSessionThreads } from '../utils/sessionThreadUtils';

import { RecentUseWarning } from './RecentUseWarning';

import type { FC } from 'react';

export interface ConfirmDeleteDialogProps {
  readonly sessions: readonly SessionSummary[];
  readonly nowMs: number;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (sessions: readonly SessionSummary[]) => void;
}

const styles = stylex.create({
  chats: {
    display: 'grid',
    gap: '0.375rem',
    gridTemplateColumns: 'minmax(0, 1fr)',
    fontSize: textSizes.ui,
  },
  chat: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },
  title: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
    color: colors.foreground,
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  aside: {
    flexShrink: 0,
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
});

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
      <ul {...stylex.props(styles.chats)}>
        {threads
          .slice(0, LISTED)
          .map(({ key, head }) => {
            return (
              <li key={key} {...stylex.props(styles.chat)}>
                <AgentDot agent={head.agent} />
                <span
                  dir="auto"
                  {...stylex.props(styles.title)}
                >
                  {titleOf(head)}
                </span>
                <span {...stylex.props(styles.aside)}>
                  {agentBadgeLabel(head.agent, head.profile)}
                </span>
              </li>
            );
          })}
        {threads.length > LISTED && (
          <li {...stylex.props(styles.aside)}>
            {t('andMore', { count: threads.length - LISTED })}
          </li>
        )}
      </ul>
      {recent != null && <RecentUseWarning title={titleOf(recent.head)} />}
    </AlertDialog>
  );
};
