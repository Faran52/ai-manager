import { useTranslation } from 'react-i18next';

import { IconButton } from '@burni-ui/react';

import { agentBadgeLabel, type AgentId } from '@config/agents';

import { cn } from '@utils/cnUtils';

import { SidebarRightIcon } from '@ui/index';

import { hasActiveMessageFilters, type MessageFilters } from '../utils/messageFilterUtils';

import { MessageFilterMenu } from './MessageFilterMenu';

import type { FC, ReactNode } from 'react';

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
  readonly detailsOpen: boolean;
  readonly menu: ReactNode;
  readonly onFiltersChange: (filters: MessageFilters) => void;
  readonly onToggleDetails: () => void;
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
  detailsOpen,
  menu,
  onFiltersChange,
  onToggleDetails,
}) => {
  const { t } = useTranslation('session');
  const filtered = hasActiveMessageFilters(filters);
  const facts = [
    agentBadgeLabel(agent, profile),
    model,
    gitBranch,
  ]
    .filter((fact) => {
      return fact != null;
    });

  return (
    <header className="
      flex shrink-0 items-center gap-1.5 border-b border-border px-4.5 py-2.5
    "
    >
      <div className="grid min-w-0 flex-1">
        <h2
          dir="auto"
          className="
            truncate foreign-line text-[15px] font-semibold text-foreground
          "
          data-session-title
        >
          {title}
        </h2>
        <p
          className="flex min-w-0 gap-1 text-body text-muted-foreground"
          data-session-meta
        >
          <span className="truncate">{facts.join(' · ')}</span>
          <span aria-hidden="true">·</span>
          <span
            className={cn('shrink-0', filtered && 'text-primary')}
            data-message-count
          >
            {filtered
              ? t('itemsShown', {
                  visible: visibleCount,
                  total: loadedCount,
                })
              : t('messageCount', { count: messageCount })}
          </span>
        </p>
      </div>
      <span
        className="
          me-1.5 inline-flex shrink-0 items-center gap-1.5 text-body
          text-muted-foreground
        "
        title={syncing ? t('checkingUpdates') : t('liveUpdates')}
        data-live
      >
        <span className={cn('size-1.5 rounded-full bg-ok', syncing && `
          animate-pulse
        `)}
        />
        {t('live')}
      </span>
      <MessageFilterMenu filters={filters} onChange={onFiltersChange} />
      <IconButton
        label={t('details')}
        pressed={detailsOpen}
        onClick={onToggleDetails}
      >
        <SidebarRightIcon className="size-3.5" />
      </IconButton>
      {menu}
    </header>
  );
};
