import { useTranslation } from 'react-i18next';

import { formatCost, formatTokens } from '@utils/formatUtils';

import type { ProjectStats } from '@services/stats/statsService';
import type { FC } from 'react';

export interface ReportMetricsProps {
  readonly stats: ProjectStats;
}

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
      className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3"
      data-report-metrics
    >
      {figures
        .map((figure) => {
          return (
            <div
              key={figure.label}
              className="rounded-xl border border-border bg-card px-4 py-3"
            >
              <dt className="text-body text-muted-foreground">{figure.label}</dt>
              <dd className="
                text-2xl font-semibold text-foreground tabular-nums
              "
              >
                {figure.value}
              </dd>
            </div>
          );
        })}
    </dl>
  );
};
