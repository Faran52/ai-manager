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
    <dl className="flex flex-wrap gap-x-11 gap-y-4" data-report-metrics>
      {figures
        .map((figure) => {
          return (
            <div key={figure.label}>
              <dt className="text-body text-muted-foreground">{figure.label}</dt>
              <dd className="font-mono text-2xl font-semibold text-foreground">
                {figure.value}
              </dd>
            </div>
          );
        })}
    </dl>
  );
};
