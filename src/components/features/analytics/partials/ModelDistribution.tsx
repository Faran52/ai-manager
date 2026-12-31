import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  BarRow,
  type BarRowItem,
  Button,
} from '@burni-ui/react';

import { maxOf } from '@utils/arrayUtils';
import { formatCost, formatTokens } from '@utils/formatUtils';

import { ROWS_SHOWN } from '../constants';

import { ReportNote } from './ReportNote';

import type { StatsModelUsage } from '@services/stats/statsService';

export interface ModelDistributionProps {
  readonly models: readonly StatsModelUsage[];
}

const tokensOf = (model: StatsModelUsage): number => {
  return model.inputTokens + model.outputTokens;
};

export const ModelDistribution: FC<ModelDistributionProps> = ({ models }) => {
  const { t } = useTranslation('analytics');
  const [expanded, setExpanded] = useState(false);
  // A model with no tokens is a synthetic placeholder and has nothing to show.
  const used = models
    .filter((model) => {
      return tokensOf(model) > 0;
    });
  const shown = expanded ? used : used.slice(0, ROWS_SHOWN);

  if (used.length === 0) {
    return <ReportNote>{t('noModels')}</ReportNote>;
  }

  const rows = shown
    .map((model) => {
      const row: BarRowItem = {
        key: model.model,
        label: model.model,
        value: tokensOf(model),
        trailing: model.costUsd == null ? undefined : formatCost(model.costUsd),
      };
      return row;
    });

  return (
    <>
      <BarRow
        label={t('models')}
        rows={rows}
        max={maxOf(used, tokensOf)}
        formatValue={formatTokens}
        data-model-distribution
      />
      {used.length > ROWS_SHOWN && (
        <div>
          <Button
            size="sm"
            onClick={() => {
              setExpanded(!expanded);
            }}
          >
            {expanded ? t('showFewer') : t('showAll', { total: used.length })}
          </Button>
        </div>
      )}
    </>
  );
};
