import { type FC, Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState, Spinner } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import {
  AnimatePresence,
  motion,
  type Transition,
} from 'motion/react';

import {
  colors,
  motion as timing,
  textSizes,
} from '@styles/tokens.stylex';

import {
  BubblesIcon,
  ChevronDownIcon,
  FolderIcon,
  SearchIcon,
} from '@ui/index';

import { pickedJoins } from '../utils/pickedJoinUtils';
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

const styles = stylex.create({
  list: {
    flexBasis: '0%',
    flexGrow: 1,
    paddingBottom: '0.75rem',
    paddingInline: '0.5rem',
    minHeight: 0,
    overflowY: 'auto',
  },
  listUnderBar: {
    paddingBottom: '5rem',
  },
  head: {
    display: 'flex',
    gap: '0.625rem',
    alignItems: 'center',
    paddingBlockStart: '0.75rem',
    paddingBlockEnd: '0.3125rem',
    paddingInline: '0.6875rem',
  },
  // Held open outside selection mode, so entering it moves nothing.
  slot: {
    flexShrink: 0,
    width: '1.125rem',
    height: '1.125rem',
  },
  heading: {
    display: 'flex',
    flexBasis: '0%',
    flexGrow: 1,
    gap: '0.375rem',
    alignItems: 'center',
    color: {
      'default': colors.mutedForeground,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.foreground,
      },
    },
    fontSize: textSizes.body,
    fontWeight: 600,
    minWidth: 0,
  },
  chevron: {
    transitionDuration: timing.fast,
    transitionProperty: 'rotate',
    transitionTimingFunction: timing.ease,
    width: '0.75rem',
    height: '0.75rem',
  },
  chevronShut: {
    rotate: '-90deg',
  },
  count: {
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 400,
    marginInlineStart: 'auto',
  },
  rows: {
    overflow: 'hidden',
  },
  loading: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '1rem',
  },
});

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

  const isPicked = (row: SessionRow): boolean => {
    return context.selection.active && context.selection.stateOf(row.sessions) !== false;
  };

  const noneMatch = listed && visible === 0 && (total > 0 || filtering);

  return (
    <ul {...stylex.props(styles.list, context.selection.active && styles.listUnderBar)}>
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
          const joins = pickedJoins(group.rows, isPicked);
          return (
            <Fragment key={group.bucket}>
              <li {...stylex.props(styles.head)}>
                <span {...stylex.props(styles.slot)}>
                  {context.selection.active && (
                    <TickBox
                      state={context.selection.stateOf(inGroup)}
                      label={t('selectNamed', { title: t(BUCKET_LABEL[group.bucket]) })}
                      onToggle={() => {
                        context.selection.toggle(inGroup);
                      }}
                    />
                  )}
                </span>
                <button
                  type="button"
                  aria-expanded={!shut}
                  data-session-group={group.bucket}
                  onClick={() => {
                    onToggleGroup(group.bucket);
                  }}
                  {...stylex.props(styles.heading)}
                >
                  {t(BUCKET_LABEL[group.bucket])}
                  <ChevronDownIcon {...stylex.props(styles.chevron, shut && styles.chevronShut)} />
                  <span {...stylex.props(styles.count)}>{group.count}</span>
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
                    {...stylex.props(styles.rows)}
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
                                  joins={joins}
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
                                  joins={joins}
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
        <li {...stylex.props(styles.loading)}>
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
