import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import type { FC } from 'react';

export interface HealthHeaderProps {
  readonly flagged: number;
}

const styles = stylex.create({
  verdict: {
    fontSize: '1.125rem',
    fontWeight: 600,
    lineHeight: '1.75rem',
  },
  flagged: {
    color: colors.warn,
  },
});

export const HealthHeader: FC<HealthHeaderProps> = ({ flagged }) => {
  const { t } = useTranslation('setup');

  return (
    <header data-health-header>
      <h2 {...stylex.props(styles.verdict, flagged > 0 && styles.flagged)}>
        {flagged === 0 ? t('healthy') : t('needsAttentionCount', { count: flagged })}
      </h2>
    </header>
  );
};
