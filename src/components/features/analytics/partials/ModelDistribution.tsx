import { type FC, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@burni-ui/react';

import { maxOf } from '@utils/arrayUtils';
import { formatCost, formatTokens } from '@utils/formatUtils';

import { BarRow } from '@ui/index';

import { ROWS_SHOWN } from '../constants';

import type { StatsModelUsage } from '@services/stats/statsService';

export interface ModelDistributionProps {
  readonly models: readonly StatsModelUsage[];
}

/*
 * Four columns rather than three: tokens and cost are two figures, and a middot
 * between them lines up only the second.
 */
const COST_GRID = `
  grid items-center gap-x-3 gap-y-2
  [grid-template-columns:minmax(0,max-content)_minmax(3.5rem,1fr)_max-content_max-content]
`;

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
    return <p className="text-body text-muted-foreground">{t('noModels')}</p>;
  }

  return (
    <>
      <ul className={COST_GRID} data-model-distribution>
        {shown
          .map((model, index) => {
            return (
              <BarRow
                index={index}
                key={model.model}
                label={model.model}
                max={maxOf(used, tokensOf)}
                value={tokensOf(model)}
                formatValue={formatTokens}
                trailing={(
                  <span className="
                    text-end font-mono text-figure text-muted-foreground
                    tabular-nums
                  "
                  >
                    {model.costUsd == null ? null : formatCost(model.costUsd)}
                  </span>
                )}
              />
            );
          })}
      </ul>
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
