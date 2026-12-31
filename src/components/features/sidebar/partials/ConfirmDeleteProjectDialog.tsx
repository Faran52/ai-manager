import { useTranslation } from 'react-i18next';

import { AlertDialog } from '@burni-ui/react';
import { TriangleAlert } from 'lucide-react';

import { agentBadgeLabel, usesClaudeStore } from '@config/agents';

import { useLastPresent } from '@ui/index';

import type { ProjectSummary } from '@services/history/historyService';
import type { FC } from 'react';

export interface ConfirmDeleteProjectDialogProps {
  readonly project: ProjectSummary | null;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (project: ProjectSummary) => void;
}

export const ConfirmDeleteProjectDialog: FC<ConfirmDeleteProjectDialogProps> = ({
  project,
  busy,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation('sidebar');
  const open = project != null;
  const target = useLastPresent(project);
  const agentLabel = target == null ? 'the agent' : agentBadgeLabel(target.agent, target.profile);
  const wholeFolder = target != null && usesClaudeStore(target.agent);

  return (
    <AlertDialog
      open={open}
      title={t('deleteProjectConfirm')}
      description={`Everything ${agentLabel} has stored for “${target?.name ?? ''}” will be permanently deleted.`}
      cancelLabel={t('cancel', { ns: 'common' })}
      intent="destructive"
      confirmLabel={t('deletePermanently', { ns: 'common' })}
      busyLabel="Deleting…"
      busy={busy}
      onClose={onClose}
      onConfirm={() => {
        if (target != null) {
          onConfirm(target);
        }
      }}
    >
      <ul className="
        list-disc ps-5 text-xs text-muted-foreground
        marker:text-muted-foreground/50
      "
      >
        <li>{`${String(target?.sessionCount ?? 0)} stored sessions, with their transcripts`}</li>
        <li>{t('renamedTitles')}</li>
        {wholeFolder ? <li>{t('deleteProjectDetail')}</li> : null}
      </ul>
      <p className="
        mt-2 flex items-center gap-1.5 text-sm font-medium text-destructive
      "
      >
        <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
        {t('cannotBeUndone')}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Your source project folder on disk is untouched; only the agent's stored history is removed.
      </p>
    </AlertDialog>
  );
};
