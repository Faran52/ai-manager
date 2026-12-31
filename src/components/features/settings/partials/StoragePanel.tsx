import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  AlertDialog,
  Button,
  Spinner,
} from '@burni-ui/react';

import { reclaimStorage } from '@lib/apis/apiClient';
import { sizeLabel } from '@utils/formatUtils';

import { useMutationRunner } from '@ui/index';

import { heldBy } from '../utils/storageHeldUtils';

import type { StorageReport } from '@services/storage/storageService';
import type { AsyncResource } from '../../history-data';

export interface StoragePanelProps {
  readonly storage: AsyncResource<StorageReport>;
}

export const StoragePanel: FC<StoragePanelProps> = ({ storage }) => {
  const { t } = useTranslation('settings');
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<string>();
  const mutation = useMutationRunner(() => {
    setNotice(t('reclaimFailed'));
  });
  const report = storage.data;
  const {
    shown,
    totalBytes,
    reclaimableBytes,
    disposable,
  } = heldBy(report);

  const freeThem = async (): Promise<void> => {
    await mutation
      .run(async () => {
        const { result } = await reclaimStorage({
          paths: disposable
            .map((entry) => {
              return entry.path;
            }),
        });

        setNotice(t('reclaimFreed', {
          count: result.removed.length,
          size: sizeLabel(result.freedBytes),
        }));

        storage.reload();
      });

    setAsking(false);
  };

  return (
    <div className="grid gap-2 text-body" data-storage-panel>
      {storage.status === 'loading' && (
        <div className="flex justify-center py-2" data-storage-loading>
          <Spinner size="sm" label={t('loading', { ns: 'common' })} />
        </div>
      )}

      {storage.status === 'error' && (
        <Alert tone="error">{storage.error}</Alert>
      )}

      {report != null && shown.length === 0 && (
        <p className="text-muted-foreground">{t('storageNone')}</p>
      )}

      {shown.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p>
              {t('storageHeld', {
                count: shown.length,
                size: sizeLabel(totalBytes),
              })}
            </p>
            {disposable.length > 0 && (
              <p className="text-muted-foreground">
                {t('reclaimAvailable', { size: sizeLabel(reclaimableBytes) })}
              </p>
            )}
            {report?.partial === true && (
              <p className="text-muted-foreground">{t('storagePartial')}</p>
            )}
          </div>
          {disposable.length > 0 && (
            <Button
              size="sm"
              onClick={() => {
                setAsking(true);
              }}
            >
              {t('reclaimAction', { size: sizeLabel(reclaimableBytes) })}
            </Button>
          )}
        </div>
      )}

      {notice != null && (
        <p className="text-muted-foreground" data-reclaim-notice>{notice}</p>
      )}

      <AlertDialog
        open={asking}
        title={t('reclaimHeading')}
        confirmLabel={t('reclaimConfirm')}
        busyLabel={t('reclaimBusy')}
        busy={mutation.busy}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={() => {
          void freeThem();
        }}
        description={t('reclaimExplain')}
        cancelLabel={t('cancel', { ns: 'common' })}
        intent="destructive"
      >
        <ul className="grid gap-0.5">
          {disposable
            .map((entry) => {
              return (
                <li key={entry.path} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate font-mono" title={entry.path}>
                    {entry.path}
                  </span>
                  <span className="tabular-nums">{sizeLabel(entry.bytes)}</span>
                </li>
              );
            })}
        </ul>
      </AlertDialog>
    </div>
  );
};
