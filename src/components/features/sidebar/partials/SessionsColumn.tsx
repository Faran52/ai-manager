import {
  type FC,
  type MouseEvent,
  type ReactNode,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  IconButton,
  Input,
  SectionHeader,
} from '@burni-ui/react';
import {
  ListChecks,
  MessagesSquare,
  PanelLeft,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { sessionLabel, type SessionSummary } from '@services/history/historyService';
import { toggleInArray } from '@utils/arrayUtils';

import { collapseTransition, useReducedMotion } from '@ui/index';

import { useBulkActions } from '../hooks/useBulkActions';
import { groupSessionsByRecency, type RecencyBucket } from '../utils/sessionGroupUtils';
import { buildSessionThreads, type SessionRow } from '../utils/sessionThreadUtils';

import { CollapsedStrip, type StripItem } from './CollapsedStrip';
import { FoldingColumn } from './FoldingColumn';
import { FunnelMenu } from './FunnelMenu';
import { SessionList } from './SessionList';
import { SessionSelectionBar } from './SessionSelectionBar';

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
  readonly onOpenMenu: (event: MouseEvent, session: SessionSummary) => void;
  readonly onDeleteSessions: (sessions: readonly SessionSummary[]) => void;
}

// A reduced-motion reader gets the end state with no travel, same as Disclosure.
const INSTANT = { duration: 0 };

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
        const head = {
          session: thread.head,
          threadKey: thread.key,
          partCount: thread.parts.length,
          messageCount: thread.messageCount,
          continuation: false,
        };

        if (thread.parts.length === 1 || !expandedThreads.includes(thread.key)) {
          const pair = [head];
          return pair;
        }

        const shownParts = [head, ...thread.parts
          .slice(1)
          .map((session) => {
            const entry = {
              session,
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

  // An icon like the fold toggle beside it, not a word: the header has room
  // for one control, and the tooltip carries the name.
  let headerAction: ReactNode;

  if (selection.active) {
    headerAction = (
      <IconButton
        label={t('cancelSelection')}
        onClick={selection.exit}
        size="sm"
      >
        <X className="size-3.5" />
      </IconButton>
    );
  }
  else if (selection.visibleSessions.length > 0) {
    headerAction = (
      <IconButton
        label={t('selectSessions')}
        onClick={selection.enter}
        size="sm"
      >
        <ListChecks className="size-3.5" />
      </IconButton>
    );
  }

  const exit = {
    width: 0,
    opacity: 0,
  };
  const initial = {
    height: 0,
    opacity: 0,
  };
  const animate = {
    height: 'auto',
    opacity: 1,
  };
  const rowExit = {
    height: 0,
    opacity: 0,
  };
  const context = {
    selectedFilePath,
    selecting: selection.active,
    selectedPaths: selection.selectedPaths,
    expandedThreads,
    projectNames,
    nowMs,
    onToggleThread: toggleThread,
    onSelect: onSelectSession,
    onToggleSelection: selection.toggle,
    onOpenMenu,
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
      <SectionHeader
        icon={<MessagesSquare className="size-3.5" />}
        label={t('sessions')}
        count={sessions.length > 0 ? sessions.length : undefined}
        casing="plain"
        action={(
          <span className="flex items-center gap-1">
            {headerAction}
            <IconButton
              label={t('hideSessions')}
              onClick={column.onClose}
              size="sm"
            >
              <PanelLeft className="size-3.5" />
            </IconButton>
          </span>
        )}
      />
      {/* Slides open under the header rather than popping the filter row
          down by its own height. */}
      <AnimatePresence initial={false}>
        {selection.active && (
          <motion.div
            key="selection-bar"
            initial={initial}
            animate={animate}
            exit={rowExit}
            transition={collapse}
            className="shrink-0 overflow-hidden"
          >
            <SessionSelectionBar
              selectedCount={selection.selectedSessions.length}
              allSelected={selection.allSelected}
              onToggleAll={selection.toggleAll}
              busy={bulk.busy}
              onDelete={() => {
                onDeleteSessions(selection.selectedSessions);
              }}
              onExport={bulk.exportSelected}
            />
          </motion.div>
        )}
      </AnimatePresence>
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
    </FoldingColumn>
  );
};
