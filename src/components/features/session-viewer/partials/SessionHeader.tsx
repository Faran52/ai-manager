import { useTranslation } from 'react-i18next';

import { IconButton } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { agentBadgeLabel, type AgentId } from '@config/agents';
import { colors, textSizes } from '@styles/tokens.stylex';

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

const pulse = stylex.keyframes({
  '50%': {
    opacity: 0.5,
  },
});

const styles = stylex.create({
  header: {
    display: 'flex',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    paddingBlock: '0.625rem',
    paddingInline: '1.125rem',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
  },
  heading: {
    display: 'grid',
    flexGrow: 1,
    flexBasis: '0%',
    minWidth: 0,
  },
  cut: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  title: {
    fontSize: '15px',
    fontWeight: 600,
    color: colors.foreground,
    textAlign: '-webkit-match-parent',
  },
  meta: {
    display: 'flex',
    gap: '0.25rem',
    minWidth: 0,
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
  count: {
    flexShrink: 0,
  },
  narrowed: {
    color: colors.primary,
  },
  live: {
    display: 'inline-flex',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    marginInlineEnd: '0.375rem',
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
  dot: {
    width: '0.375rem',
    height: '0.375rem',
    backgroundColor: colors.ok,
    borderRadius: '9999px',
  },
  beating: {
    animationName: pulse,
    animationDuration: '2s',
    animationTimingFunction: 'cubic-bezier(0.4, 0, 0.6, 1)',
    animationIterationCount: 'infinite',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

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
    <header {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.heading)}>
        <h2
          dir="auto"
          {...stylex.props(styles.cut, styles.title)}
          data-session-title
        >
          {title}
        </h2>
        <p
          {...stylex.props(styles.meta)}
          data-session-meta
        >
          <span {...stylex.props(styles.cut)}>{facts.join(' · ')}</span>
          <span aria-hidden="true">·</span>
          <span
            {...stylex.props(styles.count, filtered && styles.narrowed)}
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
        {...stylex.props(styles.live)}
        title={syncing ? t('checkingUpdates') : t('liveUpdates')}
        data-live
      >
        <span {...stylex.props(styles.dot, syncing && styles.beating)} />
        {t('live')}
      </span>
      <MessageFilterMenu filters={filters} onChange={onFiltersChange} />
      <IconButton
        label={t('details')}
        pressed={detailsOpen}
        onClick={onToggleDetails}
      >
        <SidebarRightIcon {...stylex.props(styles.icon)} />
      </IconButton>
      {menu}
    </header>
  );
};
