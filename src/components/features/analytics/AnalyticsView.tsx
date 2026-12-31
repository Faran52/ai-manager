import { useTranslation } from 'react-i18next';

import { EmptyState, Loader } from '@burni-ui/react';
import {
  BarChart3,
  CircleAlert,
  History,
} from 'lucide-react';

import { useMinLoad } from '@ui/index';

import { AnalyticsReport } from './partials';

import type { ProjectStats, SessionTokenTotals } from '@services/stats/statsService';
import type { FC } from 'react';
import type { AsyncStatus } from '../history-data';

export interface AnalyticsViewProps {
  readonly stats: ProjectStats | null | undefined;
  readonly status: AsyncStatus;
  readonly projectName: string | undefined;
  readonly onOpenSession: (session: SessionTokenTotals) => void;
}

export const AnalyticsView: FC<AnalyticsViewProps> = ({
  stats,
  status,
  projectName,
  onOpenSession,
}) => {
  const { t } = useTranslation('analytics');
  const waiting = useMinLoad(status === 'loading');

  if (waiting) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center" data-analytics-loading>
          <Loader icon={<History />} label={t('loadingAnalytics')} />
        </div>
      </div>
    );
  }

  if (projectName == null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            icon={<BarChart3 />}
            title={t('noProjectSelected', { ns: 'sidebar' })}
            hint={t('selectProjectWithSessions')}
          />
        </div>
      </div>
    );
  }

  if (stats == null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            icon={status === 'error' ? <CircleAlert /> : <BarChart3 />}
            tone={status === 'error' ? 'error' : 'neutral'}
            title={status === 'error'
              ? t('loadFailedFor', { project: projectName })
              : t('noAnalyticsFor', { project: projectName })}
            hint={status === 'error'
              ? t('tryRefreshing')
              : t('selectProjectWithSessions')}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto" data-analytics-view>
      <AnalyticsReport
        stats={stats}
        onOpenSession={onOpenSession}
      />
    </div>
  );
};
