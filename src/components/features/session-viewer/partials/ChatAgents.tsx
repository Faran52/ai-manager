import { type FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Switch } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { subagentsOf } from '../utils/subagentUtils';
import { buildTimelineModel } from '../utils/timelineUtils';

import { JumpRow } from './JumpRow';

import type { HistoryEntry } from '@services/history/historyService';
import type { MessageFilters } from '../utils/messageFilterUtils';

export interface ChatAgentsProps {
  readonly entries: readonly HistoryEntry[];
  readonly filters: MessageFilters;
  readonly includeSidechain: boolean;
  // Absent for an agent that records nothing of what its subagents did.
  readonly onToggleSidechain: (() => void)
    | undefined;
  readonly onNavigate: (index: number) => void;
}

const styles = stylex.create({
  agents: {
    gap: '0.5rem',
    display: 'flex',
    flexBasis: '0%',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
  },
  empty: {
    paddingBlock: '0.5rem',
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
  list: {
    flexBasis: '0%',
    flexGrow: 1,
    overflowY: 'auto',
    minHeight: 0,
    paddingBottom: '0.5rem',
  },
  line: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  name: {
    color: colors.foreground2,
    fontSize: textSizes.ui,
  },
  type: {
    color: colors.mutedForeground,
    fontSize: textSizes.body,
  },
});

export const ChatAgents: FC<ChatAgentsProps> = ({
  entries,
  filters,
  includeSidechain,
  onToggleSidechain,
  onNavigate,
}) => {
  const { t } = useTranslation('session');
  const subagents = useMemo(() => {
    const { rows } = buildTimelineModel(entries, filters);
    return subagentsOf(rows);
  }, [entries, filters]);

  return (
    <div {...stylex.props(styles.agents)} data-chat-agents>
      {onToggleSidechain != null && (
        <Switch
          checked={includeSidechain}
          onCheckedChange={onToggleSidechain}
          label={t('includeSubagentActivity')}
        />
      )}
      {subagents.length === 0
        ? <p {...stylex.props(styles.empty)}>{t('noSubagents')}</p>
        : (
            <ul {...stylex.props(styles.list)}>
              {subagents
                .map((subagent) => {
                  return (
                    <li key={subagent.key}>
                      <JumpRow
                        stacked
                        onJump={() => {
                          onNavigate(subagent.index);
                        }}
                      >
                        <span {...stylex.props(styles.line, styles.name)}>{subagent.name}</span>
                        {subagent.type != null && (
                          <span {...stylex.props(styles.line, styles.type)}>{subagent.type}</span>
                        )}
                      </JumpRow>
                    </li>
                  );
                })}
            </ul>
          )}
    </div>
  );
};
