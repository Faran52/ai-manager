import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Alert,
  AlertDialog,
  Button,
  Spinner,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { reclaimStorage } from '@lib/apis/apiClient';
import { sizeLabel } from '@utils/formatUtils';

import { useMutationRunner } from '@ui/index';

import { heldBy } from '../utils/storageHeldUtils';

import { SettingGroup } from './SettingGroup';
import { SettingRow } from './SettingRow';

import type { StorageReport } from '@services/storage/storageService';
import type { AsyncResource } from '../../history-data';

export interface StoragePanelProps {
  readonly storage: AsyncResource<StorageReport>;
}

const styles = stylex.create({
  panel: {
    display: 'grid',
    gap: '1.5rem',
    fontSize: textSizes.body,
  },
  loading: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '0.5rem',
  },
  note: {
    color: colors.mutedForeground,
  },
  held: {
    fontSize: textSizes.ui,
    fontVariantNumeric: 'tabular-nums',
    color: colors.mutedForeground,
  },
  entries: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.125rem',
  },
  entry: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
    fontSize: '0.75rem',
    lineHeight: '1rem',
  },
  path: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    fontFamily: fonts.mono,
    whiteSpace: 'nowrap',
  },
  size: {
    fontVariantNumeric: 'tabular-nums',
  },
});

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
    <div {...stylex.props(styles.panel)} data-storage-panel>
      {storage.status === 'loading' && (
        <div {...stylex.props(styles.loading)} data-storage-loading>
          <Spinner size="sm" label={t('loading', { ns: 'common' })} />
        </div>
      )}

      {storage.status === 'error' && (
        <Alert tone="error">{storage.error}</Alert>
      )}

      {report != null && shown.length === 0 && (
        <p {...stylex.props(styles.note)}>{t('storageNone')}</p>
      )}

      {shown.length > 0 && (
        <SettingGroup title={t('storageHeld', {
          count: shown.length,
          size: sizeLabel(totalBytes),
        })}
        >
          {shown
            .map((held) => {
              return (
                <SettingRow key={held.agent} label={held.label}>
                  <span {...stylex.props(styles.held)}>
                    {sizeLabel(held.bytes)}
                  </span>
                </SettingRow>
              );
            })}
          {report?.partial === true && <SettingRow label={t('storagePartial')} />}
        </SettingGroup>
      )}

      {disposable.length > 0 && (
        <SettingGroup title={t('storageCleanup')}>
          <SettingRow label={t('reclaimAvailable', { size: sizeLabel(reclaimableBytes) })}>
            <Button
              size="sm"
              onClick={() => {
                setAsking(true);
              }}
            >
              {t('reclaimAction', { size: sizeLabel(reclaimableBytes) })}
            </Button>
          </SettingRow>
        </SettingGroup>
      )}

      {notice != null && (
        <p {...stylex.props(styles.note)} data-reclaim-notice>{notice}</p>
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
        <ul {...stylex.props(styles.entries)}>
          {disposable
            .map((entry) => {
              return (
                <li key={entry.path} {...stylex.props(styles.entry)}>
                  <span
                    dir="ltr"
                    {...stylex.props(styles.path)}
                    title={entry.path}
                  >
                    {entry.path}
                  </span>
                  <span {...stylex.props(styles.size)}>{sizeLabel(entry.bytes)}</span>
                </li>
              );
            })}
        </ul>
      </AlertDialog>
    </div>
  );
};
