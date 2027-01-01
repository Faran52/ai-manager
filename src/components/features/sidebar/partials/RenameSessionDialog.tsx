import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  Input,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel } from '@config/agents';

import { useLastPresent } from '@ui/index';

import type { SessionSummary } from '@services/history/historyService';

export interface RenameSessionDialogProps {
  readonly open: boolean;
  readonly session: SessionSummary | null;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (session: SessionSummary, title: string) => void;
}

const styles = stylex.create({
  actions: {
    display: 'flex',
    gap: '0.5rem',
    justifyContent: 'flex-end',
    marginTop: '1.25rem',
  },
});

export const RenameSessionDialog: FC<RenameSessionDialogProps> = ({
  open,
  session,
  busy,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation('sidebar');
  const target = useLastPresent(session);
  const [syncedFrom, setSyncedFrom] = useState<SessionSummary | null>(null);
  const [title, setTitle] = useState('');

  if (target != null && target !== syncedFrom) {
    setSyncedFrom(target);
    setTitle(target.title ?? target.summary ?? target.preview ?? '');
  }

  const heading = target == null
    ? t('rename', { ns: 'common' })
    : `Rename in ${agentBadgeLabel(target.agent, target.profile)}`;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={heading}
    >
      {target == null
        ? null
        : (
            <form
              onSubmit={(event) => {
                event.preventDefault();

                if (!busy && title.trim().length > 0) {
                  onConfirm(target, title);
                }
              }}
            >
              <div>
                <Input
                  value={title}
                  onValueChange={setTitle}
                  label={t('sessionTitle')}
                  hideLabel
                  placeholder={t('sessionTitle')}
                />
              </div>
              <div {...stylex.props(styles.actions)}>
                {!busy && (
                  <Button variant="ghost" onClick={onClose}>
                    {t('cancel', { ns: 'common' })}
                  </Button>
                )}
                {title.trim().length > 0 && (
                  <Button
                    type="submit"
                    variant="primary"
                    busy={busy}
                  >
                    {busy ? 'Renaming…' : t('rename', { ns: 'common' })}
                  </Button>
                )}
              </div>
            </form>
          )}
    </Dialog>
  );
};
