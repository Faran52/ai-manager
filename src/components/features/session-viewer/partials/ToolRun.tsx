import { useTranslation } from 'react-i18next';

import { Disclosure } from '@ui/index';

import { toolSummary } from '../utils/toolSummaryUtils';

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

  const counts = new Map<string, number>();

  for (const call of calls) {
    const { label } = toolSummary(call);

    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const mapped = [...counts]
    .map(([label, count]) => {
      return `${String(count)} ${label}`;
    });
  const breakdown = new Intl.ListFormat(i18n.language, {
    type: 'conjunction',
    style: 'narrow',
  }).format(mapped);

  return (
    <div className="rounded-md border border-border" data-tool-run>
      <Disclosure
        triggerClassName="
          gap-2.5 rounded-md px-2.5 py-1.5 text-body text-foreground
          hover:bg-accent/40
        "
        summary={(
          <>
            <span className="shrink-0 font-medium">
              {t('toolCalls', { count: calls.length })}
            </span>
            <span className="min-w-0 truncate text-muted-foreground" title={breakdown}>
              {breakdown}
            </span>
          </>
        )}
      >
        <div className="space-y-1.5 border-t border-border p-1.5">
          {cards}
        </div>
      </Disclosure>
    </div>
  );
};
