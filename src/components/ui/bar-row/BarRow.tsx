import { clamp } from 'es-toolkit';
import { motion } from 'motion/react';

import { PERCENT } from '@lib/utils/formatUtils';

import { fillTransition, MOTION_STAGGER } from '../constants';
import { Tooltip } from '../tooltip/Tooltip';

import type { FC, ReactNode } from 'react';

export interface BarRowProps {
  readonly label: string;
  readonly max: number;
  readonly value: number;
  readonly formatValue: (value: number) => string;
  // Position in its list, so a list fills top to bottom rather than all at once.
  readonly index?: number | undefined;
  // A second figure, in its own column. The list adds the column to its grid.
  readonly trailing?: ReactNode;
  /*
   * A mark qualifying the label, inside the label's own cell: a pricing basis,
   * a plugin that disambiguates a skill name. Not a figure, so not a column.
   */
  readonly qualifier?: ReactNode;
}

/*
 * The columns every ranked list shares. Label and figure size to their widest
 * entry and the bar takes the rest, so the track is identical on every row.
 */
export const BAR_LIST_GRID = `
  grid items-center gap-x-3 gap-y-2
  [grid-template-columns:minmax(0,max-content)_minmax(3.5rem,1fr)_max-content]
`;

/*
 * display: contents makes the three parts cells of the list's own grid, which is
 * what keeps every bar in a card the same length.
 */
export const BarRow: FC<BarRowProps> = ({
  label,
  value,
  max,
  formatValue,
  index = 0,
  trailing,
  qualifier,
}) => {
  // The bar animates from empty, so its scale mid-flight is not the proportion.
  // data-bar-fill carries the settled figure for tests and for reading the DOM.
  const percent = clamp(max === 0 ? 0 : Math.round((value / max) * PERCENT), 0, PERCENT);

  const animate = { scaleX: percent / PERCENT };
  const initial = { scaleX: 0 };
  const transition = {
    ...fillTransition,
    delay: index * MOTION_STAGGER,
  };
  return (
    <li className="contents" data-bar-row={label}>
      <span className="flex min-w-0 items-center gap-1.5">
        <Tooltip content={label}>
          <span className="min-w-0 truncate font-mono text-body text-foreground">
            {label}
          </span>
        </Tooltip>
        {qualifier}
      </span>
      {/*
        * The fill scales rather than widening: animating width reflows every row
        * below on each frame, and a transform stays on the compositor.
        */}
      <Tooltip content={`${label}: ${formatValue(value)}`}>
        <span className="block h-1.5 overflow-hidden rounded-full bg-recess">
          <motion.span
            animate={animate}
            className="
              block h-full origin-left bg-primary
              rtl:origin-right
            "
            data-bar-fill={percent}
            initial={initial}
            transition={transition}
          />
        </span>
      </Tooltip>
      <span className="
        shrink-0 text-end font-mono text-figure whitespace-nowrap
        text-muted-foreground tabular-nums
      "
      >
        {formatValue(value)}
      </span>
      {trailing}
    </li>
  );
};
