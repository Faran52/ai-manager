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

import { SessionListRow, type SessionRowContext } from './SessionListRow';

import type { FC } from 'react';
import type { SessionRow } from '../utils/sessionThreadUtils';

export interface SessionThreadGroupProps {
  readonly head: SessionRow;
  readonly parts: readonly SessionRow[];
  readonly context: SessionRowContext;
  // The disclosure timing, already reduced to instant for a reduced-motion reader.
  readonly collapse: Transition;
}

const styles = stylex.create({
  group: {
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderStyle: 'solid',
    borderWidth: '1px',
    marginBlock: '0.125rem',
    padding: '0.25rem',
    backgroundColor: colors.card,
  },
  parts: {
    overflow: 'hidden',
    borderTopColor: colors.border,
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
}) => {
  const open = context.expandedThreads.includes(head.threadKey);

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
    <li data-open-thread={open ? '' : undefined} {...stylex.props(open && styles.group)}>
      <ul>
        <SessionListRow
          row={head}
          continuation={false}
          context={context}
        />
        <AnimatePresence initial={false}>
          {open && (
            <motion.li
              key="parts"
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
