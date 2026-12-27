import { useTranslation } from 'react-i18next';

import { maxOf } from '@utils/arrayUtils';
import { formatTokens } from '@utils/formatUtils';

import { BAR_LIST_GRID, BarRow } from '@ui/index';

import { ROWS_SHOWN } from '../constants';

import type { ToolUsage } from '@services/stats/statsService';
import type { FC } from 'react';

export interface ToolUsageListProps {
  readonly tools: readonly ToolUsage[];
}

export const ToolUsageList: FC<ToolUsageListProps> = ({ tools }) => {
  const { t } = useTranslation('common');
  const max = maxOf(tools, (entry) => {
    return entry.count;
  });

  if (tools.length === 0) {
    return <p className="text-body text-muted-foreground">{t('nothingRecorded')}</p>;
  }

  return (
    <ul className={BAR_LIST_GRID} data-tool-usage>
      {tools
        .slice(0, ROWS_SHOWN)
        .map((entry, index) => {
          return (
            <BarRow
              index={index}
              key={entry.tool}
              label={entry.tool}
              value={entry.count}
              max={max}
              formatValue={formatTokens}
            />
          );
        })}
    </ul>
  );
};
