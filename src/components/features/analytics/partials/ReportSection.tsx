import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import { colors, textSizes } from '@styles/tokens.stylex';

import { arriveInSequence } from '@ui/index';

import type { FC, ReactNode } from 'react';

export interface ReportSectionProps {
  readonly title: string;
  // What the figures in the section count, on the trailing edge.
  readonly aside?: string | undefined;
  // Position in the report, for the staggered arrival.
  readonly index: number;
  readonly children: ReactNode;
}

const styles = stylex.create({
  section: {
    display: 'grid',
    gap: '0.75rem',
    alignContent: 'start',
    gridTemplateColumns: 'minmax(0, 1fr)',
    minWidth: 0,
  },
  heading: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: textSizes.ui,
    fontWeight: 600,
  },
  aside: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

export const ReportSection: FC<ReportSectionProps> = ({
  title,
  aside,
  index,
  children,
}) => {
  return (
    <motion.section
      {...stylex.props(styles.section)}
      {...arriveInSequence(index)}
    >
      <div {...stylex.props(styles.heading)}>
        <h3 {...stylex.props(styles.title)}>{title}</h3>
        {aside != null && (
          <span {...stylex.props(styles.aside)}>{aside}</span>
        )}
      </div>
      {children}
    </motion.section>
  );
};
