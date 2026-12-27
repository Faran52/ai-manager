import {
  AnimatePresence,
  motion,
  type TargetAndTransition,
} from 'motion/react';

import { cn } from '@utils/cnUtils';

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
  readonly className: string;
  // Set on the column that can leave the pane altogether, so it slides shut when it does.
  readonly exit?: TargetAndTransition | undefined;
}

/*
 * A column is never swapped for its strip: the width springs and the content
 * cross-fades, so folding reads as one column rather than two states cutting.
 */
export const FoldingColumn: FC<FoldingColumnProps> = ({
  open,
  width,
  strip,
  children,
  className,
  exit,
}) => {
  const animate = { width: open ? width : COLLAPSED_WIDTH };
  const exitProps = exit == null ? {} : { exit };
  const initial = { opacity: 0 };
  const columnAnimate = { opacity: 1 };
  const columnExit = { opacity: 0 };
  const style = { width };
  return (
    <motion.section
      initial={false}
      animate={animate}
      {...exitProps}
      transition={foldTransition}
      className={cn(`
        relative flex min-h-0 shrink-0 flex-col overflow-hidden rounded-lg
        border border-border
      `, className)}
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
                className="flex min-h-0 min-w-0 flex-1 flex-col"
                style={style}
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
                className="flex min-h-0 flex-1"
              >
                {strip}
              </motion.div>
            )}
      </AnimatePresence>
    </motion.section>
  );
};
