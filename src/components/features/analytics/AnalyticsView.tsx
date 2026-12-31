import { useTranslation } from 'react-i18next';

import { EmptyState, Loader } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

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

const styles = stylex.create({
  centered: {
    display: 'flex',
    flexBasis: '0%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blank: {
    display: 'flex',
    flexBasis: '0%',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
  },
  view: {
    flexBasis: '0%',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
  },
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    marginInline: 'auto',
    maxWidth: '56rem',
    minHeight: '100%',
    padding: '1.5rem',
  },
});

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
    <div {...stylex.props(styles.centered)} data-analytics-loading>
      <Loader icon={<ClockIcon />} label={t('loadingAnalytics')} />
    </div>
  );

  if (project == null) {
    return (
      <div {...stylex.props(styles.blank)}>
        {waiting
          ? loader
          : (
              <div {...stylex.props(styles.centered)}>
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
        <div {...stylex.props(styles.centered)}>
          <ReportNotice
            reason={status === 'error' ? 'failed' : missing}
            projectName={project.name}
          />
        </div>
      );

  // The header stays through every state, so the period can always be changed.
  return (
    <div {...stylex.props(styles.view)} data-analytics-view>
      <div {...stylex.props(styles.page)}>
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
