import { useTranslation } from 'react-i18next';

import {
  FileText,
  GitBranch,
  ListTree,
  Users,
} from 'lucide-react';

import { agentBadgeLabel, type AgentId } from '@config/agents';

import { cn } from '@utils/cnUtils';

import { IconButton } from '@ui/index';

import { hasActiveMessageFilters, type MessageFilters } from '../utils/messageFilterUtils';

import { MessageFilterMenu } from './MessageFilterMenu';

import type { FC } from 'react';
import type { CompanionPanel } from './CompanionPane';

export interface SessionHeaderProps {
  readonly title: string;
  readonly agent: AgentId;
  readonly profile: string | undefined;
  readonly model: string | undefined;
  readonly gitBranch: string | undefined;
  readonly messageCount: number;
  readonly loadedCount: number;
  readonly visibleCount: number;
  readonly syncing: boolean;
  readonly filters: MessageFilters;
  readonly panel: CompanionPanel;
  readonly includeSidechain: boolean;
  readonly onFiltersChange: (filters: MessageFilters) => void;
  readonly onTogglePanel: (panel: CompanionPanel) => void;
  // Absent for an agent that records no subagents, so no button is drawn.
  readonly onToggleSidechain: (() => void)
    | undefined;
}

export const SessionHeader: FC<SessionHeaderProps> = ({
  title,
  agent,
  profile,
  model,
  gitBranch,
  messageCount,
  loadedCount,
  visibleCount,
  syncing,
  filters,
  panel,
  includeSidechain,
  onFiltersChange,
  onTogglePanel,
  onToggleSidechain,
}) => {
  const { t } = useTranslation('session');
  const filtersActive = hasActiveMessageFilters(filters);
  const countLabel = filtersActive
    ? t('itemsShown', {
        visible: visibleCount,
        total: loadedCount,
      })
    : t('itemsLoaded', { count: loadedCount });

  return (
    <header className="shrink-0 border-b border-border">
      <div className="flex items-center gap-3 px-4.5 pt-2.75">
        <h2
          dir="auto"
          className="
            min-w-0 flex-1 truncate foreign-line text-sm font-semibold
            text-foreground
          "
          data-session-title
        >
          {title}
        </h2>
        <span
          className="
            inline-flex shrink-0 items-center gap-1.5 text-body font-medium
            text-ok
          "
          title={syncing ? t('checkingUpdates') : t('liveUpdates')}
          data-live
        >
          <span className={cn('size-1.5 rounded-full bg-current', syncing && `
            animate-pulse
          `)}
          />
          {t('live')}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          {onToggleSidechain != null && (
            <IconButton
              variant="toolbar"
              label={t('includeSubagentActivity')}
              icon={<Users className="size-3.5" />}
              pressed={includeSidechain}
              onClick={onToggleSidechain}
            />
          )}
          {/* One segmented pair, one panel at a time (or none). */}
          <div className="
            flex items-center gap-0.5 rounded-md border border-border bg-muted
            p-0.5
          "
          >
            <IconButton
              variant="segment"
              label={t('navigator')}
              icon={<ListTree className="size-3.5" />}
              pressed={panel === 'navigator'}
              onClick={() => {
                onTogglePanel('navigator');
              }}
            />
            <IconButton
              variant="segment"
              label={t('fileEdits')}
              icon={<FileText className="size-3.5" />}
              pressed={panel === 'edits'}
              onClick={() => {
                onTogglePanel('edits');
              }}
            />
          </div>
          <MessageFilterMenu filters={filters} onChange={onFiltersChange} />
        </div>
      </div>
      {/* The sub-header: one mono line of who and what, then how much of it is
          loaded (or, once filtered, how much is shown). */}
      <div
        className="
          flex min-w-0 items-center gap-1.5 px-4.5 pt-1 pb-2.75 font-mono
          text-figure text-faint
        "
        data-session-meta
      >
        <span
          data-agent={agent}
          className="agent-dot size-1.5 shrink-0 rounded-full"
          aria-hidden
        />
        <span className="shrink-0">{agentBadgeLabel(agent, profile)}</span>
        {model != null && (
          <>
            <span className="text-dim">/</span>
            <span className="truncate">{model}</span>
          </>
        )}
        {gitBranch != null && (
          <>
            <span className="text-dim">/</span>
            <GitBranch className="size-3 shrink-0" />
            <span className="min-w-0 truncate" data-session-branch>{gitBranch}</span>
          </>
        )}
        <span className="text-dim">/</span>
        <span className="shrink-0">
          {t('messageCount', { count: messageCount })}
        </span>
        <span
          className={cn(
            'ms-auto shrink-0 ps-2 tabular-nums',
            filtersActive && 'text-primary',
          )}
          data-loaded-count
        >
          {countLabel}
        </span>
      </div>
    </header>
  );
};
