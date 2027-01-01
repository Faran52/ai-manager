import * as stylex from '@stylexjs/stylex';
import {
  AnimatePresence,
  motion,
  type Transition,
} from 'motion/react';

import {
  colors,
  radii,
} from '@styles/tokens.stylex';

import { NO_JOINS, type PickedJoins } from '../utils/pickedJoinUtils';

import { SessionListRow, type SessionRowContext } from './SessionListRow';

import type { FC } from 'react';
import type { SessionRow } from '../utils/sessionThreadUtils';

export interface SessionThreadGroupProps {
  readonly head: SessionRow;
  readonly parts: readonly SessionRow[];
  readonly context: SessionRowContext;
  // The disclosure timing, already reduced to instant for a reduced-motion reader.
  readonly collapse: Transition;
  readonly joins?: PickedJoins;
}

const styles = stylex.create({
  group: {
    'position': 'relative',
    'borderColor': {
      'default': colors.border,
      ':is([data-whole-thread-picked])': 'transparent',
    },
    'borderEndEndRadius': {
      'default': radii.lg,
      ':is([data-joins-below])': 0,
    },
    'borderEndStartRadius': {
      'default': radii.lg,
      ':is([data-joins-below])': 0,
    },
    'borderStartEndRadius': {
      'default': radii.lg,
      ':is([data-joins-above])': 0,
    },
    'borderStartStartRadius': {
      'default': radii.lg,
      ':is([data-joins-above])': 0,
    },
    'borderTopColor': {
      'default': null,
      ':is([data-joins-above])': 'transparent',
    },
    'borderBottomColor': {
      'default': null,
      ':is([data-joins-below])': 'transparent',
    },
    'borderStyle': 'solid',
    'borderWidth': '1px',
    'marginBlockEnd': {
      'default': '0.125rem',
      ':is([data-joins-below])': 0,
    },
    'marginBlockStart': {
      'default': '0.125rem',
      ':is([data-joins-above])': 0,
    },
    'padding': '0.25rem',
    'backgroundColor': {
      'default': colors.card,
      ':is([data-whole-thread-picked])': colors.accent,
    },
    // The frame's own edge, filled where a picked row outside meets one inside a part-picked thread.
    '::before': {
      position: 'absolute',
      insetBlockStart: '-1px',
      insetInline: '-1px',
      content: {
        'default': null,
        ':is([data-joins-above]:not([data-whole-thread-picked]))': '""',
      },
      backgroundColor: colors.accent,
      height: 'calc(0.25rem + 1px)',
    },
    '::after': {
      position: 'absolute',
      insetBlockEnd: '-1px',
      insetInline: '-1px',
      content: {
        'default': null,
        ':is([data-joins-below]:not([data-whole-thread-picked]))': '""',
      },
      backgroundColor: colors.accent,
      height: 'calc(0.25rem + 1px)',
    },
  },
  parts: {
    overflow: 'hidden',
    borderTopColor: {
      'default': colors.border,
      ':is([data-joins-above]:not([data-whole-thread-picked] *))': colors.accent,
      ':is([data-whole-thread-picked] *)': 'transparent',
    },
    borderTopStyle: 'solid',
    borderTopWidth: {
      'default': 0,
      ':is([data-open-thread] *)': '1px',
    },
  },
});

/*
 * The ul and head row stay mounted so parts animate into a stable parent. One
 * motion element, not one per part: AnimatePresence skips the first enter.
 */
export const SessionThreadGroup: FC<SessionThreadGroupProps> = ({
  head,
  parts,
  context,
  collapse,
  joins = NO_JOINS,
}) => {
  const [firstPart] = parts;
  const last = parts.at(-1) ?? head;
  const open = context.expandedThreads.includes(head.threadKey);
  const whole = open && [head, ...parts]
    .every((row) => {
      return joins.picked.has(row);
    });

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
  return (
    <li
      data-open-thread={open ? '' : undefined}
      data-whole-thread-picked={whole ? '' : undefined}
      data-joins-above={joins.above.has(head) ? '' : undefined}
      data-joins-below={joins.below.has(last) ? '' : undefined}
      {...stylex.props(open && styles.group)}
    >
      <ul>
        <SessionListRow
          row={head}
          continuation={false}
          context={context}
          joins={joins}
        />
        <AnimatePresence initial={false}>
          {open && (
            <motion.li
              key="parts"
              data-joins-above={firstPart != null && joins.above.has(firstPart) ? '' : undefined}
              initial={initial}
              animate={animate}
              exit={exit}
              transition={collapse}
              {...stylex.props(styles.parts)}
            >
              <ul>
                {parts
                  .map((row) => {
                    return (
                      <SessionListRow
                        key={row.session.filePath}
                        row={row}
                        continuation
                        context={context}
                        joins={joins}
                      />
                    );
                  })}
              </ul>
            </motion.li>
          )}
        </AnimatePresence>
      </ul>
    </li>
  );
};
