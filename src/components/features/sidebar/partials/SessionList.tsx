import { type FC, Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState, Spinner } from '@burni-ui/react';
import {
  AnimatePresence,
  motion,
  type Transition,
} from 'motion/react';

import { cn } from '@utils/cnUtils';

import {
  BubblesIcon,
  ChevronDownIcon,
  FolderIcon,
  SearchIcon,
} from '@ui/index';

import { groupThreadRuns, type SessionRow } from '../utils/sessionThreadUtils';

import { SessionListRow, type SessionRowContext } from './SessionListRow';
import { SessionThreadGroup } from './SessionThreadGroup';
import { TickBox } from './TickBox';

import type { SessionSummary } from '@services/history/historyService';
import type { AsyncStatus } from '../../history-data';
import type { RecencyBucket, RecencyGroup } from '../utils/sessionGroupUtils';

export interface SessionListProps {
  readonly groups: readonly RecencyGroup<SessionRow>[];
  readonly collapsedGroups: readonly RecencyBucket[];
  readonly onToggleGroup: (bucket: RecencyBucket) => void;
  readonly context: SessionRowContext;
  readonly collapse: Transition;
  readonly status: AsyncStatus;
  // A project or a report agent is picked; without one there is nothing to list.
  readonly scoped: boolean;
  // How many sessions the scope holds before the filters, and after them.
  readonly total: number;
  readonly visible: number;
  readonly filtering: boolean;
}

const BUCKET_LABEL: Record<RecencyBucket, string> = {
  today: 'recencyToday',
  week: 'recencyWeek',
  earlier: 'recencyEarlier',
};

const sessionsOf = (row: SessionRow): readonly SessionSummary[] => {
  return row.sessions;
};

// The scrolling list: recency groups that open and shut, and the states where
// there is nothing to list yet.
export const SessionList: FC<SessionListProps> = ({
  groups,
  collapsedGroups,
  onToggleGroup,
  context,
  collapse,
  status,
  scoped,
  total,
  visible,
  filtering,
}) => {
  const { t } = useTranslation('sidebar');

  const listed = status === 'ready' && scoped;
  const noneMatch = listed && visible === 0 && (total > 0 || filtering);

  return (
    <ul className={cn('min-h-0 flex-1 overflow-y-auto px-2 pb-3', context.selection.active && `
      is-selecting pb-20
    `)}
    >
      {groups
        .map((group) => {
          const shut = collapsedGroups.includes(group.bucket);

          const initial = {
            height: 0,
            opacity: 0,
          };
          const animate = {
            height: 'auto',
            opacity: 1,
          };
          const exit = {
            height: 0,
            opacity: 0,
          };
          const inGroup = group.rows.flatMap(sessionsOf);
          return (
            <Fragment key={group.bucket}>
              <li className="sidebar-group-head">
                <TickBox
                  state={context.selection.stateOf(inGroup)}
                  label={t('selectNamed', { title: t(BUCKET_LABEL[group.bucket]) })}
                  onToggle={() => {
                    context.selection.toggle(inGroup);
                  }}
                />
                <button
                  type="button"
                  aria-expanded={!shut}
                  data-session-group={group.bucket}
                  onClick={() => {
                    onToggleGroup(group.bucket);
                  }}
                  className="
                    flex min-w-0 flex-1 items-center gap-1.5 text-body
                    font-semibold text-muted-foreground
                    hover:text-foreground
                  "
                >
                  {t(BUCKET_LABEL[group.bucket])}
                  <ChevronDownIcon className={cn('size-3 transition-transform', shut && `
                    -rotate-90
                  `)}
                  />
                  <span className="ms-auto font-normal tabular-nums">{group.count}</span>
                </button>
              </li>
              {/* The group opens and shuts on the same disclosure motion as a
                thread, rather than cutting. */}
              <AnimatePresence initial={false}>
                {!shut && (
                  <motion.li
                    key="rows"
                    initial={initial}
                    animate={animate}
                    exit={exit}
                    transition={collapse}
                    className="overflow-hidden"
                  >
                    <ul>
                      {groupThreadRuns(group.rows)
                        .map(({ head, parts }, index) => {
                          /*
                       * partCount, not parts.length: a collapsed thread has no
                       * parts yet but still needs the wrapper to transition in.
                       */
                          return head.partCount > 1
                            ? (
                                <SessionThreadGroup
                                  key={head.threadKey}
                                  head={head}
                                  parts={parts}
                                  context={context}
                                  collapse={collapse}
                                />
                              )
                            : (
                                <SessionListRow
                                  key={head.session.filePath}
                                  row={head}
                                  continuation={false}
                                  index={index}
                                  context={context}
                                />
                              );
                        })}
                    </ul>
                  </motion.li>
                )}
              </AnimatePresence>
            </Fragment>
          );
        })}
      {status === 'loading' && (
        <li className="flex justify-center py-4">
          <Spinner size="sm" label={t('loading', { ns: 'common' })} />
        </li>
      )}
      {status === 'ready' && !scoped && (
        <EmptyState
          icon={<FolderIcon />}
          title={t('selectProject')}
          hint={t('selectProjectHint')}
        />
      )}
      {listed && total === 0 && !filtering && (
        <EmptyState
          icon={<BubblesIcon />}
          title={t('noSessionsYet')}
          hint={t('noStoredSessions')}
        />
      )}
      {noneMatch && (
        <EmptyState
          icon={<SearchIcon />}
          title={t('noSessionsMatch')}
          hint={t('adjustFilter')}
        />
      )}
    </ul>
  );
};
