import { useTranslation } from 'react-i18next';

import { WEEKS_SHOWN } from '../constants';

import { ActivityHeatmap } from './ActivityHeatmap';
import { ModelDistribution } from './ModelDistribution';
import { ReportMetrics } from './ReportMetrics';
import { ReportSection } from './ReportSection';
import { ToolUsageList } from './ToolUsageList';
import { TopSessions } from './TopSessions';

import type { ProjectStats, SessionTokenTotals } from '@services/stats/statsService';
import type { FC } from 'react';

export interface AnalyticsReportProps {
  readonly stats: ProjectStats;
  readonly onOpenSession: (session: SessionTokenTotals) => void;
}

export const AnalyticsReport: FC<AnalyticsReportProps> = ({ stats, onOpenSession }) => {
  const { t } = useTranslation('analytics');
  const { usageRecorded } = stats.totals;

  return (
    <div className="mx-auto grid max-w-5xl gap-6 p-6">
      <ReportMetrics stats={stats} />

      <ReportSection
        title={t('activity')}
        aside={usageRecorded ? t('lastWeeks', { weeks: WEEKS_SHOWN }) : undefined}
        index={0}
      >
        {usageRecorded
          ? <ActivityHeatmap activity={stats.activity} />
          : (
              <p className="text-body text-muted-foreground">
                {t('tokenActivityMissing')}
              </p>
            )}
      </ReportSection>

      <ReportSection
        title={t('models')}
        aside={t('unitTokensCost')}
        index={1}
      >
        <ModelDistribution models={stats.models} />
      </ReportSection>

      <ReportSection
        title={t('tools')}
        aside={t('unitCalls')}
        index={2}
      >
        <ToolUsageList tools={stats.tools} />
      </ReportSection>

      <ReportSection
        title={t('topSessions')}
        aside={usageRecorded ? t('unitTokens') : undefined}
        index={3}
      >
        <TopSessions
          sessions={stats.topSessions}
          usageRecorded={usageRecorded}
          onOpenSession={onOpenSession}
        />
      </ReportSection>
    </div>
  );
};
