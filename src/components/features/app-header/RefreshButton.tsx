import {
  type FC,
  useEffect,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { IconButton, useToast } from '@burni-ui/react';

import { ArrowsClockwiseIcon } from '@ui/index';

export interface RefreshButtonProps {
  readonly onReload: () => void;
}

const NOTE_MS = 3000;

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
      <ArrowsClockwiseIcon className="size-3.5" />
    </IconButton>
  );
};
