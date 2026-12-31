import { useTranslation } from 'react-i18next';

import { WEEKS_SHOWN } from '../constants';

import { ActivityHeatmap } from './ActivityHeatmap';
import { DayBars } from './DayBars';
import { ModelDistribution } from './ModelDistribution';
import { ReportMetrics } from './ReportMetrics';
import { ReportSection } from './ReportSection';
import { ToolUsageList } from './ToolUsageList';
import { TopSessions } from './TopSessions';

import type { ProjectStats, SessionTokenTotals } from '@services/stats/statsService';
import type { FC } from 'react';
import type { StatsRange } from '../../history-data';

export interface AnalyticsReportProps {
  readonly stats: ProjectStats;
  readonly range: StatsRange;
  readonly onOpenSession: (session: SessionTokenTotals) => void;
}

export const AnalyticsReport: FC<AnalyticsReportProps> = ({
  stats,
  range,
  onOpenSession,
}) => {
  const { t } = useTranslation('analytics');
  const { usageRecorded } = stats.totals;
  const span = range === 'all' ? t('lastWeeks', { weeks: WEEKS_SHOWN }) : t('tokensPerDay');
  const chart = range === 'all'
    ? <ActivityHeatmap activity={stats.activity} today={stats.today} />
    : (
        <DayBars
          activity={stats.activity}
          today={stats.today}
          days={Number(range)}
        />
      );

  return (
    <div className="grid gap-7">
      <ReportMetrics stats={stats} />

      <ReportSection
        title={t('activity')}
        aside={usageRecorded ? span : undefined}
        index={0}
      >
        {usageRecorded
          ? chart
          : (
              <p className="text-body text-muted-foreground">
                {t('tokenActivityMissing')}
              </p>
            )}
      </ReportSection>

      <div className="
        grid gap-x-9 gap-y-7
        lg:grid-cols-2
      "
      >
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
      </div>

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
