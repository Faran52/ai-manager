import { useTranslation } from 'react-i18next';

import { EmptyState, Loader } from '@burni-ui/react';

import {
  ChartIcon,
  ClockIcon,
  useMinLoad,
} from '@ui/index';

import {
  AnalyticsReport,
  ReportHeader,
  ReportNotice,
} from './partials';

import type { ProjectSummary } from '@services/history/historyService';
import type { ProjectStats, SessionTokenTotals } from '@services/stats/statsService';
import type { FC } from 'react';
import type { AsyncStatus, StatsRange } from '../history-data';

export interface AnalyticsViewProps {
  readonly stats: ProjectStats | null | undefined;
  readonly status: AsyncStatus;
  readonly project: ProjectSummary | null;
  readonly range: StatsRange;
  readonly onRangeChange: (range: StatsRange) => void;
  readonly onOpenSession: (session: SessionTokenTotals) => void;
}

export const AnalyticsView: FC<AnalyticsViewProps> = ({
  stats,
  status,
  project,
  range,
  onRangeChange,
  onOpenSession,
}) => {
  const { t } = useTranslation('analytics');
  const waiting = useMinLoad(status === 'loading');

  const loader = (
    <div className="flex flex-1 items-center justify-center" data-analytics-loading>
      <Loader icon={<ClockIcon />} label={t('loadingAnalytics')} />
    </div>
  );

  if (project == null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {waiting
          ? loader
          : (
              <div className="flex flex-1 items-center justify-center">
                <EmptyState
                  icon={<ChartIcon />}
                  title={t('noProjectSelected', { ns: 'sidebar' })}
                  hint={t('selectProjectWithSessions')}
                />
              </div>
            )}
      </div>
    );
  }

  const hasChats = stats != null && stats.totals.sessions > 0;
  const missing = range === 'all' || stats == null ? 'empty' : 'quiet';
  const settled = hasChats
    ? (
        <AnalyticsReport
          stats={stats}
          range={range}
          onOpenSession={onOpenSession}
        />
      )
    : (
        <div className="flex flex-1 items-center justify-center">
          <ReportNotice
            reason={status === 'error' ? 'failed' : missing}
            projectName={project.name}
          />
        </div>
      );

  // The header stays through every state, so the period can always be changed.
  return (
    <div className="min-h-0 flex-1 overflow-y-auto" data-analytics-view>
      <div className="mx-auto flex min-h-full max-w-4xl flex-col gap-6 p-6">
        <ReportHeader
          project={project}
          range={range}
          onRangeChange={onRangeChange}
        />
        {waiting ? loader : settled}
      </div>
    </div>
  );
};
