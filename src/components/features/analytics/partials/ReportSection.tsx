import { motion } from 'motion/react';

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

export const ReportSection: FC<ReportSectionProps> = ({
  title,
  aside,
  index,
  children,
}) => {
  return (
    <motion.section
      className="grid gap-3 border-t border-border pt-4"
      {...arriveInSequence(index)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-ui font-semibold">{title}</h3>
        {aside != null && (
          <span className="text-body text-muted-foreground">{aside}</span>
        )}
      </div>
      {children}
    </motion.section>
  );
};
