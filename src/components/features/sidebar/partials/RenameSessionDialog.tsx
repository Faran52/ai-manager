import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Input } from '@burni-ui/react';

import { agentBadgeLabel } from '@config/agents';

import { Modal, useLastPresent } from '@ui/index';

import type { SessionSummary } from '@services/history/historyService';

export interface RenameSessionDialogProps {
  readonly open: boolean;
  readonly session: SessionSummary | null;
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (session: SessionSummary, title: string) => void;
}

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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('rename', { ns: 'common' })}
      widthClass="max-w-md"
    >
      {target == null
        ? null
        : (
            <form
              className="p-5"
              onSubmit={(event) => {
                event.preventDefault();

                if (!busy && title.trim().length > 0) {
                  onConfirm(target, title);
                }
              }}
            >
              <h2 className="text-base font-semibold">
                {`Rename in ${agentBadgeLabel(target.agent, target.profile)}`}
              </h2>
              <div className="mt-4">
                <Input
                  value={title}
                  onValueChange={setTitle}
                  label={t('sessionTitle')}
                  hideLabel
                  placeholder={t('sessionTitle')}
                />
              </div>
              <div className="mt-5 flex justify-end gap-2">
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
    </Modal>
  );
};
