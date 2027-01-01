import { ResizeHandle } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import type { WidthRange } from '@ui/index';
import type { FC } from 'react';

export interface ColumnGapProps {
  // A folded column has no width to resize, but the gap still has to be
  // here or its card border lands flush against the next one's.
  readonly resizable: boolean;
  readonly label: string;
  readonly value: number;
  readonly range: WidthRange;
  readonly onResize: (width: number) => void;
}

const styles = stylex.create({
  spacer: {
    flexShrink: 0,
    width: '0.5625rem',
  },
  // The cards have edges of their own, so the line between them waits to be pointed at.
  handle: {
    opacity: {
      'default': 0,
      ':is(:hover, :focus-visible, [data-dragging])': 1,
    },
  },
});

// The gap after a column: a drag handle while it is open, a spacer while it is folded.
export const ColumnGap: FC<ColumnGapProps> = ({
  resizable,
  label,
  value,
  range,
  onResize,
}) => {
  if (!resizable) {
    return <div data-column-spacer {...stylex.props(styles.spacer)} />;
  }

  return (
    <ResizeHandle
      label={label}
      size={value}
      minSize={range.min}
      maxSize={range.max}
      keyboardResizeBy={24}
      onResize={onResize}
      {...stylex.props(styles.handle)}
    />
  );
};
