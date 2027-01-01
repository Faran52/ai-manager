import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { WarningIcon } from '@ui/index';

import type { FC } from 'react';

export interface RecentUseWarningProps {
  readonly title: string;
}

const styles = stylex.create({
  warning: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'flex-start',
    marginTop: '0.75rem',
    color: colors.warn,
    fontSize: textSizes.body,
  },
  icon: {
    flexShrink: 0,
    marginTop: '0.125rem',
    width: '0.875rem',
    height: '0.875rem',
  },
});

export const RecentUseWarning: FC<RecentUseWarningProps> = ({ title }) => {
  const { t } = useTranslation('sidebar');

  return (
    <p {...stylex.props(styles.warning)}>
      <WarningIcon {...stylex.props(styles.icon)} />
      {t('deleteWhileRunning', { title })}
    </p>
  );
};
