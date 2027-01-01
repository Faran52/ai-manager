import * as stylex from '@stylexjs/stylex';
import {
  AnimatePresence,
  motion,
  type TargetAndTransition,
} from 'motion/react';

import { colors, radii } from '@styles/tokens.stylex';

import { fadeTransition, foldTransition } from '@ui/index';

import { COLLAPSED_WIDTH } from '../hooks/usePaneLayout';

import type { FC, ReactNode } from 'react';

export interface FoldingColumnProps {
  readonly open: boolean;
  readonly width: number;
  // What the column shows once folded: its strip of marks.
  readonly strip: ReactNode;
  readonly children: ReactNode;
  // The surface colour: the projects column sits on the sidebar tone, the sessions on the background.
  readonly surface: 'sidebar' | 'background';
  // Set on the column that can leave the pane altogether, so it slides shut when it does.
  readonly exit?: TargetAndTransition | undefined;
}

const styles = stylex.create({
  column: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderStyle: 'solid',
    borderWidth: '1px',
    minHeight: 0,
    overflow: 'hidden',
  },
  sidebar: {
    backgroundColor: colors.sidebar,
  },
  background: {
    backgroundColor: colors.background,
  },
  content: {
    display: 'flex',
    flexBasis: '0%',
    flexDirection: 'column',
    flexGrow: 1,
    minWidth: 0,
    minHeight: 0,
  },
  sized: (width: string) => ({
    width,
  }),
  strip: {
    display: 'flex',
    flexBasis: '0%',
    flexGrow: 1,
    minHeight: 0,
  },
});

/*
 * A column is never swapped for its strip: the width springs and the content
 * cross-fades, so folding reads as one column rather than two states cutting.
 */
export const FoldingColumn: FC<FoldingColumnProps> = ({
  open,
  width,
  strip,
  children,
  surface,
  exit,
}) => {
  const animate = { width: open ? width : COLLAPSED_WIDTH };
  const exitProps = exit == null ? {} : { exit };
  const initial = { opacity: 0 };
  const columnAnimate = { opacity: 1 };
  const columnExit = { opacity: 0 };
  const sized = styles.sized(`${String(width)}px`);
  return (
    <motion.section
      initial={false}
      animate={animate}
      {...exitProps}
      transition={foldTransition}
      data-glass-pane
      {...stylex.props(styles.column, styles[surface])}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {open
          ? (
              <motion.div
                key="open"
                initial={initial}
                animate={columnAnimate}
                exit={columnExit}
                transition={fadeTransition}
                {...stylex.props(styles.content, sized)}
              >
                {children}
              </motion.div>
            )
          : (
              <motion.div
                key="strip"
                initial={initial}
                animate={columnAnimate}
                exit={columnExit}
                transition={fadeTransition}
                {...stylex.props(styles.strip)}
              >
                {strip}
              </motion.div>
            )}
      </AnimatePresence>
    </motion.section>
  );
};
