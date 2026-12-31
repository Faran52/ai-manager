import { useTranslation } from 'react-i18next';

import { AlertDialog } from '@burni-ui/react';

import { agentBadgeLabel, usesClaudeStore } from '@config/agents';

import { tildePath } from '@utils/formatUtils';

import {
  CheckIcon,
  CloseIcon,
  useLastPresent,
  WarningIcon,
} from '@ui/index';

import { RECENT_MS } from '../constants';
import { chatsIn, type ProjectDeletion } from '../utils/projectDeletionUtils';

import type { FC } from 'react';

export interface ConfirmDeleteProjectDialogProps {
  readonly deletion: ProjectDeletion | null;
  readonly nowMs: number;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (deletion: ProjectDeletion) => void;
}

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
      <ul className="grid grid-cols-1 gap-2 text-ui">
        <li className="flex items-start gap-2">
          <CloseIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
          <div className="min-w-0">
            <p>{t('chatTally', { count })}</p>
            <ul className="
              flex flex-wrap gap-x-3 gap-y-0.5 text-body text-muted-foreground
            "
            >
              {projects
                .map((project) => {
                  return (
                    <li
                      key={`${project.agent}:${project.id}`}
                      className="tabular-nums"
                    >
                      {`${agentBadgeLabel(project.agent, project.profile)} ${String(project.sessionCount)}`}
                    </li>
                  );
                })}
            </ul>
          </div>
        </li>
        {hasMemories && (
          <li className="flex items-start gap-2">
            <CloseIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
            <span className="min-w-0">{t('deleteProjectDetail')}</span>
          </li>
        )}
        <li className="flex items-start gap-2 text-muted-foreground">
          <CheckIcon className="mt-0.5 size-3.5 shrink-0" />
          <span className="min-w-0 wrap-anywhere">
            {path == null ? t('codeStays') : t('codeInStays', { path: tildePath(path) })}
          </span>
        </li>
      </ul>
      {recent && (
        <p className="mt-3 flex items-start gap-2 text-body text-warn">
          <WarningIcon className="mt-0.5 size-3.5 shrink-0" />
          {t('deleteWhileRunning', { title: name })}
        </p>
      )}
    </AlertDialog>
  );
};
