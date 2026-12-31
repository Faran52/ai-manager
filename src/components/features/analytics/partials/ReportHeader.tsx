import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel } from '@config/agents';
import { colors, textSizes } from '@styles/tokens.stylex';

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

const styles = stylex.create({
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.75rem',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  identity: {
    minWidth: 0,
  },
  name: {
    overflow: 'hidden',
    fontSize: '1.125rem',
    fontWeight: 600,
    lineHeight: '1.75rem',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  agent: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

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
    <header {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.identity)}>
        <h2 {...stylex.props(styles.name)}>{project.name}</h2>
        <p {...stylex.props(styles.agent)}>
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
