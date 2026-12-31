import {
  type FC,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Input } from '@burni-ui/react';

import { agentBadgeLabel, type AgentId } from '@config/agents';

import { cn } from '@utils/cnUtils';

import { previewOf } from '../utils/navigatorUtils';
import { buildTimelineModel } from '../utils/timelineUtils';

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
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-chat-outline>
      <Input
        value={filter}
        onValueChange={setFilter}
        label={t('searchMessageNavigator')}
        hideLabel
        placeholder={t('searchMessageNavigator')}
      />
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {visibleRows.length === 0
          ? (
              <p className="px-2 py-8 text-center text-xs text-muted-foreground">
                {t('noNavigatorMessages')}
              </p>
            )
          : (
              <ol className="space-y-px">
                {visibleRows
                  .map((row) => {
                  // The assistant reads by its agent's name and hue, the way the
                  // session list marks it; every other kind keeps its plain word.
                    const roleLabel = row.kind === 'assistant'
                      ? agentBadgeLabel(agent, profile)
                      : t(row.kind);

                    return (
                      <li key={row.key}>
                        <button
                          type="button"
                          className="
                            flex w-full gap-2.5 rounded-md px-2.5 py-1.5
                            text-start
                            hover:bg-accent
                            focus-visible:outline-2 focus-visible:outline-ring
                          "
                          aria-label={`${roleLabel} ${String(row.position)}`}
                          onClick={() => {
                            onNavigate(row.index);
                          }}
                        >
                          {/* The count in its own column, the way the mock keeps
                            the number small beside a two-line preview. */}
                          <span className="
                            mt-px w-4 shrink-0 font-mono text-figure text-dim
                            tabular-nums
                          "
                          >
                            {String(row.position).padStart(2, '0')}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="
                              mb-0.5 flex items-center gap-1.5 text-eyebrow
                              font-semibold tracking-wide text-muted-foreground
                              uppercase
                            "
                            >
                              {/* The role reads as colour, the same question the
                                session list answers with the agent circle. */}
                              {row.kind === 'assistant'
                                ? (
                                    <span
                                      data-agent={agent}
                                      className="
                                        agent-dot size-1.5 shrink-0 rounded-full
                                      "
                                    />
                                  )
                                : (
                                    <span className={cn(
                                      'size-1.5 shrink-0 rounded-full',
                                      row.kind === 'user'
                                        ? 'bg-muted-foreground'
                                        : 'bg-primary/70',
                                    )}
                                    />
                                  )}
                              {roleLabel}
                            </span>
                            <span className="
                              line-clamp-2 text-body/snug text-foreground-2
                            "
                            >
                              {row.preview || roleLabel}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ol>
            )}
      </div>
    </div>
  );
};
