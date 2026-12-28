import { useTranslation } from 'react-i18next';

import { Check, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';

import { agentBadgeLabel } from '@config/agents';

import {
  projectKeyOf,
  sessionLabel,
  type SessionSummary,
} from '@services/history/historyService';
import { cn } from '@utils/cnUtils';
import { formatTimeAgo } from '@utils/formatUtils';

import { arriveInSequence, Tooltip } from '@ui/index';

import type { FC, MouseEvent } from 'react';
import type { SessionRow } from '../utils/sessionThreadUtils';

/*
 * What every row reads from the pane. One object rather than a dozen props, since
 * a thread group forwards it to each of its parts.
 */
export interface SessionRowContext {
  readonly selectedFilePath: string | null;
  readonly selecting: boolean;
  readonly selectedPaths: readonly string[];
  readonly expandedThreads: readonly string[];
  // Shown only once rows can span more than one project (a report agent's own).
  readonly projectNames: ReadonlyMap<string, string> | null;
  readonly nowMs: number;
  readonly onToggleThread: (key: string) => void;
  readonly onSelect: (session: SessionSummary) => void;
  readonly onToggleSelection: (session: SessionSummary) => void;
  readonly onOpenMenu: (event: MouseEvent, session: SessionSummary) => void;
}

export interface SessionListRowProps {
  readonly row: SessionRow;
  // A thread's later part, indented under its head.
  readonly continuation: boolean;
  // Position in the list, for the staggered arrival; parts arrive with their head.
  readonly index?: number;
  readonly context: SessionRowContext;
}

// The whole `<li>`: nested in a thread's own `<ul>` or standing directly in
// the session list, a row is styled the same either way.
export const SessionListRow: FC<SessionListRowProps> = ({
  row,
  continuation,
  index = 0,
  context,
}) => {
  const { t, i18n } = useTranslation('sidebar');
  const { session } = row;
  const active = session.filePath === context.selectedFilePath;
  const selectedForDelete = context.selectedPaths.includes(session.filePath);
  const agentName = agentBadgeLabel(session.agent, session.profile);
  const projectKey = projectKeyOf(session.agent, session.projectId);
  const threaded = row.partCount > 1;
  const open = context.expandedThreads.includes(row.threadKey);
  const highlighted = selectedForDelete || (!context.selecting && active);

  return (
    <motion.li
      className={cn('sidebar-row', continuation && 'ps-4', highlighted && `
        is-active
      `)}
      {...arriveInSequence(index)}
    >
      {context.selecting && (
        <span
          className="sidebar-check shrink-0"
          data-checked={selectedForDelete}
          aria-hidden="true"
        >
          <Check className="size-3" strokeWidth={3} />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <button
          type="button"
          onClick={() => {
            if (context.selecting) {
              context.onToggleSelection(session);
            }
            else {
              context.onSelect(session);
            }
          }}
          onContextMenu={(event) => {
            if (context.selecting) {
              event.preventDefault();
            }
            else {
              context.onOpenMenu(event, session);
            }
          }}
          aria-current={context.selecting ? undefined : active}
          aria-pressed={context.selecting ? selectedForDelete : undefined}
          data-session-item={session.filePath}
          className="flex min-w-0 flex-col gap-0.5 text-start"
        >
          <span className="flex w-full items-baseline gap-2">
            <span
              dir="auto"
              className="
                min-w-0 flex-1 truncate foreign-line text-sm font-medium
                text-foreground
              "
            >
              {sessionLabel(session)}
            </span>
            <span className="shrink-0 font-mono text-figure text-faint">
              {formatTimeAgo(session.lastTimestampMs, context.nowMs, i18n.language)}
            </span>
          </span>
        </button>
        <span className="
          flex min-w-0 items-center gap-2 text-body text-muted-foreground
        "
        >
          <span
            className="agent-dot size-1.5 shrink-0 rounded-full"
            data-agent={session.agent}
            title={agentName}
          />
          <span className="sr-only">{agentName}</span>
          <span className="shrink-0">{t('messageCount', { count: row.messageCount })}</span>
          {context.projectNames != null && (
            <span
              dir="auto"
              className="min-w-0 truncate foreign-line"
            >
              {context.projectNames.get(projectKey) ?? session.projectId}
            </span>
          )}
          {threaded && (
            <Tooltip content={t('threadParts', { count: row.partCount })}>
              <button
                type="button"
                aria-expanded={open}
                aria-label={t('threadParts', { count: row.partCount })}
                data-thread-toggle={row.threadKey}
                onClick={() => {
                  context.onToggleThread(row.threadKey);
                }}
                className="sidebar-thread-toggle ms-auto"
              >
                <ChevronDown className="size-3" />
              </button>
            </Tooltip>
          )}
        </span>
      </div>
    </motion.li>
  );
};
