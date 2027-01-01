import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { WEEKS_SHOWN } from '../constants';

import { ActivityHeatmap } from './ActivityHeatmap';
import { DayBars } from './DayBars';
import { ModelDistribution } from './ModelDistribution';
import { ReportMetrics } from './ReportMetrics';
import { ReportNote } from './ReportNote';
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

const styles = stylex.create({
  report: {
    display: 'grid',
    gap: '1.75rem',
    gridTemplateColumns: 'minmax(0, 1fr)',
  },
  pair: {
    display: 'grid',
    columnGap: '2.25rem',
    gridTemplateColumns: { 'default': 'minmax(0, 1fr)', '@media (width >= 64rem)': 'repeat(2, minmax(0, 1fr))' },
    rowGap: '1.75rem',
  },
});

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
    <div {...stylex.props(styles.report)}>
      <ReportMetrics stats={stats} />

      <ReportSection
        title={t('activity')}
        aside={usageRecorded ? span : undefined}
        index={0}
      >
        {usageRecorded
          ? chart
          : (
              <ReportNote>{t('tokenActivityMissing')}</ReportNote>
            )}
      </ReportSection>

      <div {...stylex.props(styles.pair)}>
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
