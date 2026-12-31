import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import {
  colors,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { formatCost, formatTokens } from '@utils/formatUtils';

import type { ProjectStats } from '@services/stats/statsService';
import type { FC } from 'react';

export interface ReportMetricsProps {
  readonly stats: ProjectStats;
}

const styles = stylex.create({
  figures: {
    display: 'grid',
    gap: '0.75rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))',
  },
  figure: {
    paddingBlock: '0.75rem',
    paddingInline: '1rem',
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderStyle: 'solid',
    borderWidth: '1px',
    backgroundColor: colors.card,
  },
  label: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
  value: {
    fontSize: '1.5rem',
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 600,
    lineHeight: '2rem',
    color: colors.foreground,
  },
});

export const ReportMetrics: FC<ReportMetricsProps> = ({ stats }) => {
  const { t } = useTranslation('analytics');
  const { totals } = stats;
  const priced = stats.models
    .some((model) => {
      return model.costUsd != null;
    });
  const figures = [
    {
      label: t('sessions', { ns: 'sidebar' }),
      value: String(totals.sessions),
    },
    {
      label: t('turns'),
      value: formatTokens(totals.messages),
    },
    {
      label: t('tokens'),
      value: totals.usageRecorded
        ? formatTokens(totals.billingTokens)
        : t('notRecorded', { ns: 'common' }),
    },
    ...priced
      ? [{
          label: t('costEstimated'),
          value: formatCost(totals.costUsd),
        }]
      : [],
  ];

  return (
    <dl
      {...stylex.props(styles.figures)}
      data-report-metrics
    >
      {figures
        .map((figure) => {
          return (
            <div
              key={figure.label}
              {...stylex.props(styles.figure)}
            >
              <dt {...stylex.props(styles.label)}>{figure.label}</dt>
              <dd {...stylex.props(styles.value)}>
                {figure.value}
              </dd>
            </div>
          );
        })}
    </dl>
  );
};
