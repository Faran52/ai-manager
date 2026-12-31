import { useTranslation } from 'react-i18next';

import { BarRow, type BarRowItem } from '@burni-ui/react';

import { formatTokens } from '@utils/formatUtils';

import { ROWS_SHOWN } from '../constants';

import { ReportNote } from './ReportNote';

import type { ToolUsage } from '@services/stats/statsService';
import type { FC } from 'react';

export interface ToolUsageListProps {
  readonly tools: readonly ToolUsage[];
}

export const ToolUsageList: FC<ToolUsageListProps> = ({ tools }) => {
  const { t } = useTranslation('common');

  if (tools.length === 0) {
    return <ReportNote>{t('nothingRecorded')}</ReportNote>;
  }

  const rows = tools
    .slice(0, ROWS_SHOWN)
    .map((entry) => {
      const row: BarRowItem = {
        key: entry.tool,
        label: entry.tool,
        value: entry.count,
      };
      return row;
    });

  return (
    <BarRow
      label={t('tools', { ns: 'analytics' })}
      rows={rows}
      formatValue={formatTokens}
      data-tool-usage
    />
  );
};
