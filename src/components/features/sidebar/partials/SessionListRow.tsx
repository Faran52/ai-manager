import { useTranslation } from 'react-i18next';

import { IconButton } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import { agentBadgeLabel } from '@config/agents';
import {
  colors,
  motion as timing,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import {
  projectKeyOf,
  sessionLabel,
  type SessionSummary,
} from '@services/history/historyService';
import { formatTimeAgo } from '@utils/formatUtils';

import {
  AgentDot,
  arriveInSequence,
  TrashIcon,
} from '@ui/index';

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

const styles = stylex.create({
  row: {
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    gap: '0.625rem',
    alignItems: 'center',
    borderRadius: {
      'default': '0.4375rem',
      ':is([data-open-thread] *)': radii.sm,
    },
    marginBlock: {
      'default': '0.125rem',
      ':is([data-open-thread] *)': '0.0625rem',
    },
    outlineColor: {
      'default': null,
      ':has(button:focus-visible)': colors.ring,
    },
    outlineOffset: {
      'default': null,
      ':has(button:focus-visible)': '-2px',
    },
    outlineStyle: {
      'default': null,
      ':has(button:focus-visible)': 'solid',
    },
    outlineWidth: {
      'default': null,
      ':has(button:focus-visible)': '2px',
    },
    paddingBlock: '0.375rem',
    paddingInline: '0.6875rem',
    textAlign: 'start',
    backgroundColor: {
      'default': null,
      ':hover': `color-mix(in srgb, ${colors.accent} 60%, transparent)`,
    },
    transitionDuration: timing.fast,
    transitionProperty: 'color, background-color',
    transitionTimingFunction: timing.ease,
    width: '100%',
    minHeight: '3.125rem',
  },
  part: {
    borderTopColor: colors.border,
    borderTopStyle: 'solid',
    borderTopWidth: {
      'default': 0,
      ':is([data-open-thread] li + li)': '1px',
    },
    paddingInlineStart: '1.5rem',
  },
  active: {
    backgroundColor: colors.accent,
  },
  edge: {
    '::before': {
      position: 'absolute',
      insetBlock: '0.5625rem',
      insetInlineStart: 0,
      borderBottomRightRadius: '3px',
      borderTopRightRadius: '3px',
      content: '""',
      backgroundColor: colors.primary,
      width: '3px',
    },
  },
  // Picked neighbours read as one block.
  picked: {
    borderEndEndRadius: {
      'default': null,
      ':has(+ [data-picked], + li > ul > [data-picked]:first-child)': 0,
      ':is(li:has(+ [data-picked], + li > ul > [data-picked]:first-child) > ul > :last-child)': 0,
    },
    borderEndStartRadius: {
      'default': null,
      ':has(+ [data-picked], + li > ul > [data-picked]:first-child)': 0,
      ':is(li:has(+ [data-picked], + li > ul > [data-picked]:first-child) > ul > :last-child)': 0,
    },
    borderStartEndRadius: {
      'default': null,
      ':is([data-picked] + *, [data-picked] + li > ul > :first-child, li:has(> ul > [data-picked]:last-child) + *)': 0,
    },
    borderStartStartRadius: {
      'default': null,
      ':is([data-picked] + *, [data-picked] + li > ul > :first-child, li:has(> ul > [data-picked]:last-child) + *)': 0,
    },
    marginBlock: 0,
  },
  slot: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    width: '1.125rem',
  },
  dot: {
    display: 'grid',
    gridColumnStart: 1,
    gridRowStart: 1,
  },
  gone: {
    opacity: 0,
  },
  givesWay: {
    opacity: {
      default: null,
      [stylex.when.ancestor(':focus-within')]: 0,
      [stylex.when.ancestor(':hover')]: 0,
    },
  },
  text: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    '::after': {
      position: 'absolute',
      inset: 0,
      content: '""',
    },
    'display': 'block',
    'textAlign': 'start',
    'width': '100%',
  },
  name: {
    overflow: 'hidden',
    display: 'block',
    color: colors.foreground,
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.25rem',
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  meta: {
    display: 'flex',
    gap: '0.25rem',
    alignItems: 'center',
    color: colors.mutedForeground,
    fontSize: textSizes.body,
    minWidth: 0,
  },
  agent: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  messages: {
    flexShrink: 0,
  },
  project: {
    overflow: 'hidden',
    textAlign: '-webkit-match-parent',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    minWidth: 0,
  },
  end: {
    display: 'grid',
    flexShrink: 0,
    alignItems: 'center',
    justifyItems: 'end',
    minWidth: '1.75rem',
  },
  when: {
    gridColumnStart: 1,
    gridRowStart: 1,
    color: colors.mutedForeground,
    fontSize: textSizes.body,
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
  bin: {
    position: 'relative',
    zIndex: 1,
    gridColumnStart: 1,
    gridRowStart: 1,
    marginInlineEnd: '-0.375rem',
    opacity: {
      default: 0,
      [stylex.when.ancestor(':focus-within')]: 1,
      [stylex.when.ancestor(':hover')]: 1,
    },
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
});

const rowMarker = stylex.defaultMarker();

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
      data-picked={selection.active && picked !== false ? '' : undefined}
      {...arriveInSequence(index)}
      {...stylex.props(
        styles.row,
        continuation && styles.part,
        highlighted && styles.active,
        highlighted && (selection.active ? styles.picked : styles.edge),
        rowMarker,
      )}
    >
      <span {...stylex.props(styles.slot)}>
        <span {...stylex.props(styles.dot, selection.active ? styles.gone : styles.givesWay)}>
          <AgentDot agent={session.agent} />
        </span>
        <TickBox
          pointerOnly
          quiet={!selection.active}
          state={picked}
          label={t('selectNamed', { title: label })}
          onToggle={(event) => {
            act(event, false);
          }}
        />
      </span>
      <div {...stylex.props(styles.text)}>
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
          {...stylex.props(styles.title)}
        >
          <span
            dir="auto"
            {...stylex.props(styles.name)}
          >
            {label}
          </span>
        </button>
        <span {...stylex.props(styles.meta)}>
          <span {...stylex.props(styles.agent)}>{agentName}</span>
          <span aria-hidden="true">·</span>
          <span {...stylex.props(styles.messages)}>{t('messageCount', { count: row.messageCount })}</span>
          {context.projectNames != null && (
            <>
              <span aria-hidden="true">·</span>
              <span
                dir="auto"
                {...stylex.props(styles.project)}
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
      <span {...stylex.props(styles.end)}>
        <span {...stylex.props(styles.when, !selection.active && styles.givesWay)}>
          {formatTimeAgo(session.lastTimestampMs, context.nowMs, i18n.language)}
        </span>
        {!selection.active && (
          <span {...stylex.props(styles.bin)}>
            <IconButton
              size="sm"
              label={t('delete', { ns: 'common' })}
              control={OUT_OF_TAB_ORDER}
              onClick={() => {
                context.onDelete(row.sessions);
              }}
            >
              <TrashIcon {...stylex.props(styles.icon)} />
            </IconButton>
          </span>
        )}
      </span>
    </motion.li>
  );
};
