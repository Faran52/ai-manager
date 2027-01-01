import { useTranslation } from 'react-i18next';

import { Disclosure } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import { runSteps } from '../utils/runSummaryUtils';

import { ToolExecutionCard } from './ToolExecutionCard';

import type { ToolCall, ToolOutcome } from '@services/history/historyService';
import type { FC } from 'react';

export interface ToolRunProps {
  readonly calls: readonly ToolCall[];
  readonly outcomeFor: (toolUseId: string) => ToolOutcome | undefined;
}

const styles = stylex.create({
  run: {
    marginInlineStart: '-0.5rem',
  },
  summary: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  cards: {
    borderInlineStartColor: colors.border,
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: '1px',
    marginInlineStart: '0.375rem',
    paddingInlineStart: '0.75rem',
  },
});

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
        summary={<span title={summary} {...stylex.props(styles.summary)}>{summary}</span>}
        {...stylex.props(styles.run)}
      >
        <div {...stylex.props(styles.cards)}>
          {cards}
        </div>
      </Disclosure>
    </div>
  );
};
