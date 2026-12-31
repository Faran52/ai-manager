import { ResizeHandle } from '@burni-ui/react';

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

// The gap after a column: a drag handle while it is open, a spacer while it is folded.
export const ColumnGap: FC<ColumnGapProps> = ({
  resizable,
  label,
  value,
  range,
  onResize,
}) => {
  if (!resizable) {
    return <div className="w-2.25 shrink-0" />;
  }

  return (
    <ResizeHandle
      className="column-gap"
      label={label}
      size={value}
      minSize={range.min}
      maxSize={range.max}
      keyboardResizeBy={24}
      onResize={onResize}
    />
  );
};
