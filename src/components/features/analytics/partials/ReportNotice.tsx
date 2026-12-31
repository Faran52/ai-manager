import { useTranslation } from 'react-i18next';

import { EmptyState } from '@burni-ui/react';

import { AlertIcon, ChartIcon } from '@ui/index';

import type { FC } from 'react';

export interface ReportNoticeProps {
  readonly reason: 'failed' | 'empty' | 'quiet';
  readonly projectName: string;
}

// What stands where the report would be, and what to do about it.
export const ReportNotice: FC<ReportNoticeProps> = ({ reason, projectName }) => {
  const { t } = useTranslation('analytics');

  if (reason === 'failed') {
    return (
      <EmptyState
        icon={<AlertIcon />}
        tone="error"
        title={t('loadFailedFor', { project: projectName })}
        hint={t('tryRefreshing')}
      />
    );
  }

  return reason === 'quiet'
    ? (
        <EmptyState
          icon={<ChartIcon />}
          title={t('nothingInRange')}
          hint={t('nothingInRangeHint')}
        />
      )
    : (
        <EmptyState
          icon={<ChartIcon />}
          title={t('noAnalyticsFor', { project: projectName })}
          hint={t('selectProjectWithSessions')}
        />
      );
};
