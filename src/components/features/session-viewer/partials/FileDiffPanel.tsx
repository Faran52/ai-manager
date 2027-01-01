import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Diff,
  Spinner,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { useFileHistory } from '../../history-data';

export interface FileDiffPanelProps {
  readonly sessionId: string;
  readonly path: string;
}

const styles = stylex.create({
  loading: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '0.75rem',
  },
  note: {
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
  panel: {
    gap: '0.5rem',
    display: 'grid',
  },
  versions: {
    gap: '0.25rem',
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
  },
});

export const FileDiffPanel: FC<FileDiffPanelProps> = ({ sessionId, path }) => {
  const { t } = useTranslation('session');
  const [version, setVersion] = useState<number>();
  const snapshot = useFileHistory({
    sessionId,
    path,
    version,
  });

  if (snapshot.status === 'loading') {
    return (
      <div {...stylex.props(styles.loading)}>
        <Spinner size="sm" label={t('loading', { ns: 'common' })} />
      </div>
    );
  }

  const versions = snapshot.data?.history.versions ?? [];
  const diff = snapshot.data?.diff;

  if (versions.length === 0) {
    return (
      <p {...stylex.props(styles.note)} data-file-diff-empty>
        {snapshot.status === 'error' ? t('diffFailed') : t('noSnapshots')}
      </p>
    );
  }

  return (
    <div {...stylex.props(styles.panel)} data-file-diff>
      <div {...stylex.props(styles.versions)}>
        {versions
          .map((entry) => {
            const shown = diff?.version === entry.version;

            return (
              <Button
                key={entry.version}
                size="sm"
                variant={shown ? 'primary' : 'ghost'}
                aria-pressed={shown}
                onClick={() => {
                  setVersion(entry.version);
                }}
              >
                {t('versionLabel', { version: entry.version })}
              </Button>
            );
          })}
      </div>

      {diff?.firstRecorded === true && (
        <p {...stylex.props(styles.note)}>{t('firstSnapshot')}</p>
      )}

      {diff != null && diff.hunks.length > 0
        ? <Diff data-patch-view hunks={diff.hunks} />
        : (
            <p {...stylex.props(styles.note)} data-file-diff-unchanged>
              {t('noChangeRecorded')}
            </p>
          )}
    </div>
  );
};
