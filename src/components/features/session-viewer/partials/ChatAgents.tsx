import { type FC, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Switch } from '@burni-ui/react';

import { subagentsOf } from '../utils/subagentUtils';
import { buildTimelineModel } from '../utils/timelineUtils';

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
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-chat-agents>
      {onToggleSidechain != null && (
        <Switch
          checked={includeSidechain}
          onCheckedChange={onToggleSidechain}
          label={t('includeSubagentActivity')}
        />
      )}
      {subagents.length === 0
        ? <p className="py-2 text-body text-muted-foreground">{t('noSubagents')}</p>
        : (
            <ul className="min-h-0 flex-1 overflow-y-auto pb-2">
              {subagents
                .map((subagent) => {
                  return (
                    <li key={subagent.key}>
                      <button
                        type="button"
                        className="
                          grid w-full rounded-md px-2.5 py-1.5 text-start
                          hover:bg-accent
                          focus-visible:outline-2 focus-visible:outline-ring
                        "
                        onClick={() => {
                          onNavigate(subagent.index);
                        }}
                      >
                        <span className="truncate text-ui text-foreground-2">{subagent.name}</span>
                        {subagent.type != null && (
                          <span className="
                            truncate text-body text-muted-foreground
                          "
                          >
                            {subagent.type}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}
    </div>
  );
};
