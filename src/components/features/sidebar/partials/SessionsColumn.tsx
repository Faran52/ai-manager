import {
  type FC,
  type MouseEvent,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  IconButton,
  Input,
  SectionHeader,
} from '@burni-ui/react';
import { AnimatePresence, motion } from 'motion/react';

import { sessionLabel, type SessionSummary } from '@services/history/historyService';
import { toggleInArray } from '@utils/arrayUtils';

import {
  BubblesIcon,
  CheckCircleIcon,
  collapseTransition,
  SidebarLeftIcon,
  useReducedMotion,
} from '@ui/index';

import { useBulkActions } from '../hooks/useBulkActions';
import { groupSessionsByRecency, type RecencyBucket } from '../utils/sessionGroupUtils';
import {
  buildSessionThreads,
  countThreads,
  type SessionRow,
} from '../utils/sessionThreadUtils';

import { CollapsedStrip, type StripItem } from './CollapsedStrip';
import { FoldingColumn } from './FoldingColumn';
import { FunnelMenu } from './FunnelMenu';
import { SessionList } from './SessionList';
import { SessionSelectionBar } from './SessionSelectionBar';
import { TickBox } from './TickBox';

import type { AsyncStatus } from '../../history-data';
import type { ColumnLayout } from '../hooks/usePaneLayout';
import type { SessionFilters } from '../hooks/useSessionFilters';
import type { SessionSelection } from '../hooks/useSessionSelection';

export interface SessionsColumnProps {
  readonly column: ColumnLayout;
  readonly sessions: readonly SessionSummary[];
  readonly sessionsStatus: AsyncStatus;
  // A project or a report agent is picked; without one there is nothing to list.
  readonly scoped: boolean;
  // What an export file is named for; undefined falls back to a generic name.
  readonly scopeName: string | undefined;
  readonly filters: SessionFilters;
  readonly selection: SessionSelection;
  readonly selectedFilePath: string | null;
  // Set only once rows can span more than one project (a report agent's own).
  readonly projectNames: ReadonlyMap<string, string> | null;
  readonly nowMs: number;
  readonly onSelectSession: (session: SessionSummary) => void;
  readonly onOpenMenu: (event: MouseEvent, row: SessionRow) => void;
  readonly onDeleteSessions: (sessions: readonly SessionSummary[]) => void;
}

// A reduced-motion reader gets the end state with no travel, same as Disclosure.
const INSTANT = { duration: 0 };

const BAR_AWAY = {
  y: 24,
  opacity: 0,
};

const BAR_SHOWN = {
  y: 0,
  opacity: 1,
};

// The right column: the session list, its filters, and the selection bar over it.
export const SessionsColumn: FC<SessionsColumnProps> = ({
  column,
  sessions,
  sessionsStatus,
  scoped,
  scopeName,
  filters,
  selection,
  selectedFilePath,
  projectNames,
  nowMs,
  onSelectSession,
  onOpenMenu,
  onDeleteSessions,
}) => {
  const { t } = useTranslation('sidebar');
  const reduceMotion = useReducedMotion();
  // One disclosure timing for the thread parts, the groups and the selection bar.
  const collapse = reduceMotion ? INSTANT : collapseTransition;
  const [expandedThreads, setExpandedThreads] = useState<readonly string[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<readonly RecencyBucket[]>([]);
  const bulk = useBulkActions(selection.selectedSessions, scopeName);

  // Resuming or compacting a session writes a fresh transcript, so one piece of
  // work arrives as several files, shown as one row that opens to its parts.
  const rows = useMemo((): readonly SessionRow[] => {
    return buildSessionThreads(filters.visibleSessions, filters.order)
      .flatMap((thread) => {
        const shut = !expandedThreads.includes(thread.key);
        const head = {
          session: thread.head,
          sessions: shut ? thread.parts : [thread.head],
          threadKey: thread.key,
          partCount: thread.parts.length,
          messageCount: thread.messageCount,
          continuation: false,
        };

        if (thread.parts.length === 1 || shut) {
          const pair = [head];
          return pair;
        }

        const shownParts = [head, ...thread.parts
          .slice(1)
          .map((session) => {
            const entry = {
              session,
              sessions: [session],
              threadKey: thread.key,
              partCount: 1,
              messageCount: session.messageCount,
              continuation: true,
            };
            return entry;
          })];
        return shownParts;
      });
  }, [
    expandedThreads,
    filters.order,
    filters.visibleSessions,
  ]);

  const groups = useMemo(() => {
    return groupSessionsByRecency(rows, nowMs);
  }, [nowMs, rows]);

  const toggleThread = (key: string): void => {
    setExpandedThreads((current) => {
      return toggleInArray(current, key);
    });
  };

  const toggleGroup = (bucket: RecencyBucket): void => {
    setCollapsedGroups((current) => {
      return toggleInArray(current, bucket);
    });
  };

  const stripItems = (): readonly StripItem[] => {
    return rows
      .map((row) => {
        const entry = {
          id: row.session.filePath,
          label: sessionLabel(row.session),
          agent: row.session.agent,
          selected: row.session.filePath === selectedFilePath,
          onSelect: (): void => {
            onSelectSession(row.session);
          },
        };
        return entry;
      });
  };

  const shownRows = groups
    .filter((group) => {
      return !collapsedGroups.includes(group.bucket);
    })
    .flatMap((group) => {
      return group.rows;
    });
  const pickedCount = countThreads(selection.selectedSessions);

  const exit = {
    width: 0,
    opacity: 0,
  };
  const context = {
    selectedFilePath,
    selection,
    expandedThreads,
    projectNames,
    nowMs,
    onToggleThread: toggleThread,
    onSelect: onSelectSession,
    onExtendSelection: (row: SessionRow): void => {
      selection.extendTo(row, shownRows);
    },
    onOpenMenu,
    onDelete: onDeleteSessions,
  };
  return (
    <FoldingColumn
      open={column.open}
      width={column.width}
      className="glass-pane bg-background"
      exit={exit}
      strip={(
        <CollapsedStrip
          expandLabel={t('showSessions')}
          listLabel={t('sessions')}
          items={stripItems()}
          onExpand={column.onOpen}
        />
      )}
    >
      {selection.active
        ? (
            <div className="selection-head">
              <TickBox
                state={selection.stateOf(selection.visibleSessions)}
                label={t('selectAllSessions')}
                onToggle={() => {
                  selection.toggle(selection.visibleSessions);
                }}
              />
              <span className="
                min-w-0 flex-1 truncate text-ui font-semibold tabular-nums
              "
              >
                {pickedCount === 0 ? t('selectAllSessions') : t('selectedCount', { count: pickedCount })}
              </span>
              <Button size="sm" onClick={selection.exit}>{t('selectionDone')}</Button>
            </div>
          )
        : (
            <SectionHeader
              icon={<BubblesIcon className="size-3.5" />}
              label={t('sessions')}
              count={sessions.length > 0 ? sessions.length : undefined}
              casing="plain"
              action={(
                <span className="flex items-center gap-1">
                  {selection.visibleSessions.length > 0 && (
                    <IconButton
                      label={t('selectSessions')}
                      onClick={selection.enter}
                      size="sm"
                    >
                      <CheckCircleIcon className="size-3.5" />
                    </IconButton>
                  )}
                  <IconButton
                    label={t('hideSessions')}
                    onClick={column.onClose}
                    size="sm"
                  >
                    <SidebarLeftIcon className="size-3.5" />
                  </IconButton>
                </span>
              )}
            />
          )}
      <div className="flex shrink-0 items-center gap-1.5 px-3 pb-2">
        <Input
          value={filters.text}
          onValueChange={filters.setText}
          label={t('filterSessions')}
          hideLabel
          placeholder={t('filterSessions')}
          disabled={!scoped}
          className="min-w-0 flex-1"
        />
        <FunnelMenu
          label={t('filterAndSortSessions')}
          dateFilter={filters.dateFilter}
          onDateFilterChange={filters.setDateFilter}
          order={filters.order}
          onOrderChange={filters.setOrder}
        />
      </div>
      <SessionList
        groups={groups}
        collapsedGroups={collapsedGroups}
        onToggleGroup={toggleGroup}
        collapse={collapse}
        status={sessionsStatus}
        scoped={scoped}
        total={sessions.length}
        visible={filters.visibleSessions.length}
        filtering={filters.filtering}
        context={context}
      />
      <AnimatePresence initial={false}>
        {pickedCount > 0 && (
          <motion.div
            key="selection-bar"
            initial={BAR_AWAY}
            animate={BAR_SHOWN}
            exit={BAR_AWAY}
            transition={collapse}
            className="selection-float"
          >
            <SessionSelectionBar
              selectedCount={pickedCount}
              busy={bulk.busy}
              onDelete={() => {
                onDeleteSessions(selection.selectedSessions);
              }}
              onExport={bulk.exportSelected}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </FoldingColumn>
  );
};
