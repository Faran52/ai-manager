import {
  type FC,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Input } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel, type AgentId } from '@config/agents';
import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import { AgentDot } from '@ui/index';

import { previewOf } from '../utils/navigatorUtils';
import { buildTimelineModel } from '../utils/timelineUtils';

import { JumpRow } from './JumpRow';

import type { HistoryEntry } from '@services/history/historyService';
import type { MessageFilters } from '../utils/messageFilterUtils';

export interface ChatOutlineProps {
  readonly entries: readonly HistoryEntry[];
  // The session's agent, so an assistant row reads in its hue and by its name,
  // the way the session list marks it.
  readonly agent: AgentId;
  // Which sibling root the session came from, so the name carries the same
  // qualifier the session list badge does.
  readonly profile?: string | undefined;
  readonly filters: MessageFilters;
  readonly onNavigate: (index: number) => void;
}

interface NavigatorEntry {
  // Row position, separators included, because that is what the timeline scrolls to.
  readonly index: number;
  // Position among messages alone, because that is what the reader is counting.
  readonly position: number;
  readonly kind: HistoryEntry['kind'];
  readonly key: string;
  readonly preview: string;
}

const styles = stylex.create({
  outline: {
    gap: '0.5rem',
    display: 'flex',
    flexBasis: '0%',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0,
  },
  scroller: {
    flexBasis: '0%',
    flexGrow: 1,
    overflowY: 'auto',
    minHeight: 0,
    paddingBottom: '0.5rem',
  },
  empty: {
    paddingBlock: '2rem',
    paddingInline: '0.5rem',
    color: colors.mutedForeground,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    textAlign: 'center',
  },
  item: {
    marginBottom: { 'default': '1px', ':last-child': 0 },
  },
  count: {
    flexShrink: 0,
    color: colors.dim,
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
    fontVariantNumeric: 'tabular-nums',
    marginTop: '1px',
    width: '1rem',
  },
  message: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  role: {
    gap: '0.375rem',
    alignItems: 'center',
    color: colors.mutedForeground,
    display: 'flex',
    fontSize: textSizes.eyebrow,
    fontWeight: 600,
    letterSpacing: '0.025em',
    textTransform: 'uppercase',
    marginBottom: '0.125rem',
  },
  dot: {
    backgroundColor: `color-mix(in oklab, ${colors.primary} 70%, transparent)`,
    borderRadius: '9999px',
    flexShrink: 0,
    height: '0.375rem',
    width: '0.375rem',
  },
  userDot: {
    backgroundColor: colors.mutedForeground,
  },
  preview: {
    overflow: 'hidden',
    color: colors.foreground2,
    display: '-webkit-box',
    fontSize: textSizes.body,
    lineHeight: 1.375,
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
  },
});

export const ChatOutline: FC<ChatOutlineProps> = ({
  entries,
  agent,
  profile,
  filters,
  onNavigate,
}) => {
  const { t } = useTranslation('session');
  const [filter, setFilter] = useState('');
  const rows = useMemo(() => {
    // Two numbers per message: where the timeline scrolls to, and what the
    // reader counts. Separators land in the first and not the second.
    const messages = buildTimelineModel(entries, filters).rows
      .flatMap((row, index) => {
        const pair = row.kind === 'date'
          ? []
          : [{
              row,
              index,
            }];
        return pair;
      });

    return messages
      .map<NavigatorEntry>((message, position) => {
        const entry = {
          index: message.index,
          position: position + 1,
          kind: message.row.entry.kind,
          key: message.row.key,
          preview: previewOf(message.row.entry),
        };
        return entry;
      });
  }, [entries, filters]);
  const needle = filter
    .trim()
    .toLowerCase();
  const visibleRows = needle.length === 0
    ? rows
    : rows
        .filter((row) => {
          const label = row.kind === 'assistant' ? agentBadgeLabel(agent, profile) : t(row.kind);

          return row.preview
            .toLowerCase()
            .includes(needle)
            || label
              .toLowerCase()
              .includes(needle);
        });

  return (
    <div {...stylex.props(styles.outline)} data-chat-outline>
      <Input
        value={filter}
        onValueChange={setFilter}
        label={t('searchMessageNavigator')}
        hideLabel
        placeholder={t('searchMessageNavigator')}
      />
      <div {...stylex.props(styles.scroller)}>
        {visibleRows.length === 0
          ? (
              <p {...stylex.props(styles.empty)}>
                {t('noNavigatorMessages')}
              </p>
            )
          : (
              <ol>
                {visibleRows
                  .map((row) => {
                  // The assistant reads by its agent's name and hue, the way the
                  // session list marks it; every other kind keeps its plain word.
                    const roleLabel = row.kind === 'assistant'
                      ? agentBadgeLabel(agent, profile)
                      : t(row.kind);

                    return (
                      <li key={row.key} {...stylex.props(styles.item)}>
                        <JumpRow
                          label={`${roleLabel} ${String(row.position)}`}
                          onJump={() => {
                            onNavigate(row.index);
                          }}
                        >
                          {/* The count in its own column, the way the mock keeps
                            the number small beside a two-line preview. */}
                          <span {...stylex.props(styles.count)}>
                            {String(row.position).padStart(2, '0')}
                          </span>
                          <span {...stylex.props(styles.message)}>
                            <span {...stylex.props(styles.role)}>
                              {/* The role reads as colour, the same question the
                                session list answers with the agent circle. */}
                              {row.kind === 'assistant'
                                ? <AgentDot agent={agent} />
                                : (
                                    <span {...stylex.props(styles.dot, row.kind === 'user' && styles.userDot)} />
                                  )}
                              {roleLabel}
                            </span>
                            <span {...stylex.props(styles.preview)}>
                              {row.preview || roleLabel}
                            </span>
                          </span>
                        </JumpRow>
                      </li>
                    );
                  })}
              </ol>
            )}
      </div>
    </div>
  );
};
