import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';

import { runSteps } from '../utils/runSummaryUtils';

import { ToolExecutionCard } from './ToolExecutionCard';

import type { ToolCall, ToolOutcome } from '@services/history/historyService';
import type { FC } from 'react';

export interface ToolRunProps {
  readonly calls: readonly ToolCall[];
  readonly outcomeFor: (toolUseId: string) => ToolOutcome | undefined;
}

export const ToolRun: FC<ToolRunProps> = ({ calls, outcomeFor }) => {
  const { t, i18n } = useTranslation('session');
  const cards = calls
    .map((call, index) => {
      return (
        <ToolExecutionCard
          key={`${call.id}-${String(index)}`}
          call={call}
          outcome={outcomeFor(call.id)}
        />
      );
    });

  if (cards.length === 1) {
    return <>{cards}</>;
  }

  const phrases = runSteps(calls)
    .map(({ labelKey, count }) => {
      return t(labelKey, { count });
    });
  const joined = new Intl.ListFormat(i18n.language, {
    type: 'unit',
    style: 'short',
  }).format(phrases);
  const summary = joined
    .charAt(0)
    .toLocaleUpperCase(i18n.language) + joined.slice(1);

  return (
    <div data-tool-run>
      <Disclosure
        lazy
        size="sm"
        className="-ms-2"
        summary={<span className="min-w-0 truncate" title={summary}>{summary}</span>}
      >
        <div className="ms-1.5 border-s border-border ps-3">
          {cards}
        </div>
      </Disclosure>
    </div>
  );
};
