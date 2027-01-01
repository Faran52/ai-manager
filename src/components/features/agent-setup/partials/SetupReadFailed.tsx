import { useTranslation } from 'react-i18next';

import { Button, EmptyState } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { AlertIcon } from '@ui/index';

import type { FC } from 'react';

export interface SetupReadFailedProps {
  readonly error: string | undefined;
  readonly onRetry: () => void;
}

const styles = stylex.create({
  notice: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    justifyItems: 'center',
    overflowWrap: 'anywhere',
  },
});

export const SetupReadFailed: FC<SetupReadFailedProps> = ({ error, onRetry }) => {
  const { t } = useTranslation('setup');

  return (
    <div {...stylex.props(styles.notice)} data-setup-read-failed>
      <EmptyState
        icon={<AlertIcon />}
        tone="error"
        title={t('setupReadFailed')}
        hint={error}
      />
      <Button size="sm" onClick={onRetry}>{t('tryAgain')}</Button>
    </div>
  );
};
