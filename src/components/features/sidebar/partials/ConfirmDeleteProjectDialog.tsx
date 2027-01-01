import { useTranslation } from 'react-i18next';

import { AlertDialog } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel, usesClaudeStore } from '@config/agents';
import { colors, textSizes } from '@styles/tokens.stylex';

import { tildePath } from '@utils/formatUtils';

import {
  CheckIcon,
  CloseIcon,
  useLastPresent,
} from '@ui/index';

import { RECENT_MS } from '../constants';
import { chatsIn, type ProjectDeletion } from '../utils/projectDeletionUtils';

import { RecentUseWarning } from './RecentUseWarning';

import type { FC } from 'react';

export interface ConfirmDeleteProjectDialogProps {
  readonly deletion: ProjectDeletion | null;
  readonly nowMs: number;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (deletion: ProjectDeletion) => void;
}

const styles = stylex.create({
  lines: {
    display: 'grid',
    gap: '0.5rem',
    gridTemplateColumns: 'minmax(0, 1fr)',
    fontSize: textSizes.ui,
  },
  line: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'flex-start',
  },
  stays: {
    color: colors.mutedForeground,
  },
  icon: {
    flexShrink: 0,
    marginTop: '0.125rem',
    width: '0.875rem',
    height: '0.875rem',
  },
  goes: {
    color: colors.destructive,
  },
  text: {
    minWidth: 0,
  },
  path: {
    overflowWrap: 'anywhere',
  },
  agents: {
    display: 'flex',
    flexWrap: 'wrap',
    columnGap: '0.75rem',
    rowGap: '0.125rem',
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
  tally: {
    fontVariantNumeric: 'tabular-nums',
  },
});

const NOTHING: ProjectDeletion = {
  name: '',
  path: undefined,
  projects: [],
  everything: true,
};

export const ConfirmDeleteProjectDialog: FC<ConfirmDeleteProjectDialogProps> = ({
  deletion,
  nowMs,
  busy,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation('sidebar');
  const target = useLastPresent(deletion) ?? NOTHING;
  const {
    name,
    path,
    projects,
  } = target;
  const count = chatsIn(target);
  const hasMemories = projects
    .some((project) => {
      return usesClaudeStore(project.agent);
    });
  const recent = projects
    .some((project) => {
      return nowMs - project.lastActivityMs < RECENT_MS;
    });

  return (
    <AlertDialog
      open={deletion != null}
      title={target.everything
        ? t('deleteProjectChatsConfirm', { name })
        : t('deleteSomeProjectChatsConfirm', {
            count,
            name,
          })}
      description={t('deleteIsFinal')}
      cancelLabel={t('cancel', { ns: 'common' })}
      intent="destructive"
      confirmLabel={t('deleteChats', { count })}
      busyLabel={t('deleting')}
      busy={busy}
      onClose={onClose}
      onConfirm={() => {
        if (deletion != null) {
          onConfirm(deletion);
        }
      }}
    >
      <ul {...stylex.props(styles.lines)}>
        <li {...stylex.props(styles.line)}>
          <CloseIcon {...stylex.props(styles.icon, styles.goes)} />
          <div {...stylex.props(styles.text)}>
            <p>{t('chatTally', { count })}</p>
            <ul {...stylex.props(styles.agents)}>
              {projects
                .map((project) => {
                  return (
                    <li
                      key={`${project.agent}:${project.id}`}
                      {...stylex.props(styles.tally)}
                    >
                      {`${agentBadgeLabel(project.agent, project.profile)} ${String(project.sessionCount)}`}
                    </li>
                  );
                })}
            </ul>
          </div>
        </li>
        {hasMemories && (
          <li {...stylex.props(styles.line)}>
            <CloseIcon {...stylex.props(styles.icon, styles.goes)} />
            <span {...stylex.props(styles.text)}>{t('deleteProjectDetail')}</span>
          </li>
        )}
        <li {...stylex.props(styles.line, styles.stays)}>
          <CheckIcon {...stylex.props(styles.icon)} />
          <span {...stylex.props(styles.text, styles.path)}>
            {path == null ? t('codeStays') : t('codeInStays', { path: tildePath(path) })}
          </span>
        </li>
      </ul>
      {recent && <RecentUseWarning title={name} />}
    </AlertDialog>
  );
};
