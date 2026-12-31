import { useTranslation } from 'react-i18next';

import { IconButton } from '@burni-ui/react';
import { motion } from 'motion/react';

import { agentBadgeLabel } from '@config/agents';

import {
  projectKeyOf,
  sessionLabel,
  type SessionSummary,
} from '@services/history/historyService';
import { cn } from '@utils/cnUtils';
import { formatTimeAgo } from '@utils/formatUtils';

import { arriveInSequence, TrashIcon } from '@ui/index';

import { ThreadToggle } from './ThreadToggle';
import { TickBox } from './TickBox';

import type { FC, MouseEvent } from 'react';
import type { SessionSelection } from '../hooks/useSessionSelection';
import type { SessionRow } from '../utils/sessionThreadUtils';

/*
 * What every row reads from the pane. One object rather than a dozen props, since
 * a thread group forwards it to each of its parts.
 */
export interface SessionRowContext {
  readonly selectedFilePath: string | null;
  readonly selection: SessionSelection;
  readonly expandedThreads: readonly string[];
  // Shown only once rows can span more than one project (a report agent's own).
  readonly projectNames: ReadonlyMap<string, string> | null;
  readonly nowMs: number;
  readonly onToggleThread: (key: string) => void;
  readonly onSelect: (session: SessionSummary) => void;
  readonly onExtendSelection: (row: SessionRow) => void;
  readonly onOpenMenu: (event: MouseEvent, row: SessionRow) => void;
  readonly onDelete: (sessions: readonly SessionSummary[]) => void;
}

export interface SessionListRowProps {
  readonly row: SessionRow;
  // A thread's later part, indented under its head.
  readonly continuation: boolean;
  // Position in the list, for the staggered arrival; parts arrive with their head.
  readonly index?: number;
  readonly context: SessionRowContext;
}

// The Delete key on the row does the same, so the bin is for the pointer alone.
const OUT_OF_TAB_ORDER = { tabIndex: -1 };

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
  const { selection } = context;
  const picked = selection.stateOf(row.sessions);
  const label = sessionLabel(session);
  const agentName = agentBadgeLabel(session.agent, session.profile);
  const projectKey = projectKeyOf(session.agent, session.projectId);
  const threaded = row.partCount > 1;
  const open = context.expandedThreads.includes(row.threadKey);
  const highlighted = selection.active ? picked !== false : active;

  const act = (event: MouseEvent, opens: boolean): void => {
    if (event.shiftKey) {
      context.onExtendSelection(row);
    }
    else if (!opens || selection.active || event.metaKey || event.ctrlKey) {
      selection.toggle(row.sessions);
    }
    else {
      context.onSelect(session);
    }
  };

  return (
    <motion.li
      className={cn('sidebar-row', continuation && 'ps-6', highlighted && `
        is-active
      `)}
      data-picked={selection.active && picked !== false ? '' : undefined}
      {...arriveInSequence(index)}
    >
      <span className="sidebar-row-slot">
        <span
          className="agent-dot size-1.5 rounded-full"
          data-agent={session.agent}
          aria-hidden="true"
        />
        <TickBox
          pointerOnly
          state={picked}
          label={t('selectNamed', { title: label })}
          onToggle={(event) => {
            act(event, false);
          }}
        />
      </span>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={(event) => {
            act(event, true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Delete' || event.key === 'Backspace') {
              event.preventDefault();
              context.onDelete(selection.selectedSessions.length > 0 ? selection.selectedSessions : row.sessions);
            }
          }}
          data-menu-row
          onContextMenu={(event) => {
            if (selection.active) {
              event.preventDefault();
            }
            else {
              context.onOpenMenu(event, row);
            }
          }}
          aria-current={selection.active ? undefined : active}
          aria-pressed={selection.active ? picked : undefined}
          data-session-item={session.filePath}
          className="block w-full text-start"
        >
          <span
            dir="auto"
            className="
              block truncate foreign-line text-sm font-medium text-foreground
            "
          >
            {label}
          </span>
        </button>
        <span className="
          flex min-w-0 items-center gap-1 text-body text-muted-foreground
        "
        >
          <span className="truncate">{agentName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{t('messageCount', { count: row.messageCount })}</span>
          {context.projectNames != null && (
            <>
              <span aria-hidden="true">·</span>
              <span
                dir="auto"
                className="min-w-0 truncate foreign-line"
              >
                {context.projectNames.get(projectKey) ?? session.projectId}
              </span>
            </>
          )}
          {threaded && (
            <ThreadToggle
              threadKey={row.threadKey}
              open={open}
              label={t('threadParts', { count: row.partCount })}
              onToggle={context.onToggleThread}
            />
          )}
        </span>
      </div>
      <span className="sidebar-row-end">
        <span className="
          sidebar-row-when text-body whitespace-nowrap text-muted-foreground
          tabular-nums
        "
        >
          {formatTimeAgo(session.lastTimestampMs, context.nowMs, i18n.language)}
        </span>
        {!selection.active && (
          <span className="sidebar-row-bin">
            <IconButton
              size="sm"
              label={t('delete', { ns: 'common' })}
              control={OUT_OF_TAB_ORDER}
              onClick={() => {
                context.onDelete(row.sessions);
              }}
            >
              <TrashIcon className="size-3.5" />
            </IconButton>
          </span>
        )}
      </span>
    </motion.li>
  );
};
