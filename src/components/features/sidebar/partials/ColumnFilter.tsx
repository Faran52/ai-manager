import { Input } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import type { FC, ReactNode } from 'react';

export interface ColumnFilterProps {
  readonly label: string;
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly disabled?: boolean;
  // The column's funnel, beside the field.
  readonly children: ReactNode;
}

const styles = stylex.create({
  row: {
    display: 'flex',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    paddingBottom: '0.5rem',
    paddingInline: '0.75rem',
  },
  field: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
});

export const ColumnFilter: FC<ColumnFilterProps> = ({
  label,
  value,
  onValueChange,
  disabled = false,
  children,
}) => {
  return (
    <div {...stylex.props(styles.row)}>
      <Input
        value={value}
        onValueChange={onValueChange}
        label={label}
        hideLabel
        placeholder={label}
        disabled={disabled}
        {...stylex.props(styles.field)}
      />
      {children}
    </div>
  );
};
