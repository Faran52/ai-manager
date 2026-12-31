import {
  type FC,
  useEffect,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { IconButton, useToast } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { ArrowsClockwiseIcon } from '@ui/index';

export interface RefreshButtonProps {
  readonly onReload: () => void;
}

const NOTE_MS = 3000;

const styles = stylex.create({
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

export const RefreshButton: FC<RefreshButtonProps> = ({ onReload }) => {
  const { t } = useTranslation('common');
  const { push } = useToast();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!refreshing) {
      return undefined;
    }

    const timeout = window.setTimeout(() => {
      setRefreshing(false);
    }, NOTE_MS);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [refreshing]);

  return (
    <IconButton
      size="sm"
      placement="bottom"
      label={refreshing ? t('refreshing') : t('refresh')}
      busy={refreshing}
      onClick={() => {
        setRefreshing(true);
        onReload();
        push({ text: t('refreshingToast') });
      }}
    >
      <ArrowsClockwiseIcon {...stylex.props(styles.icon)} />
    </IconButton>
  );
};
