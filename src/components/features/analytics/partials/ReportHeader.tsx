import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@burni-ui/react';

import { agentBadgeLabel } from '@config/agents';

import type { ProjectSummary } from '@services/history/historyService';
import type { FC } from 'react';
import type { StatsRange } from '../../history-data';

export interface ReportHeaderProps {
  readonly project: ProjectSummary;
  readonly range: StatsRange;
  readonly onRangeChange: (range: StatsRange) => void;
}

const RANGES: readonly (readonly [range: StatsRange, labelKey: string])[] = [
  ['7', 'range7'],
  ['30', 'range30'],
  ['all', 'rangeAll'],
];

export const ReportHeader: FC<ReportHeaderProps> = ({
  project,
  range,
  onRangeChange,
}) => {
  const { t } = useTranslation('analytics');
  const options = RANGES
    .map(([value, labelKey]) => {
      const option = {
        value,
        label: t(labelKey),
      };
      return option;
    });

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="truncate text-lg font-semibold">{project.name}</h2>
        <p className="text-body text-muted-foreground">
          {agentBadgeLabel(project.agent, project.profile)}
        </p>
      </div>
      <SegmentedControl
        label={t('rangeLabel')}
        value={range}
        options={options}
        onValueChange={onRangeChange}
      />
    </header>
  );
};
