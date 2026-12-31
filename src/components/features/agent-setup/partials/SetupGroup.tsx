import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface SetupGroupProps {
  readonly label: string;
  readonly children: ReactNode;
}

const styles = stylex.create({
  group: {
    display: 'grid',
    gap: '0.75rem',
    gridTemplateColumns: '7rem minmax(0, 1fr)',
  },
  label: {
    color: colors.mutedForeground,
  },
  values: {
    minWidth: 0,
  },
});

// The label column is fixed so the values line up down the page.
export const SetupGroup: FC<SetupGroupProps> = ({ label, children }) => {
  return (
    <div {...stylex.props(styles.group)}>
      <dt {...stylex.props(styles.label)}>{label}</dt>
      <dd {...stylex.props(styles.values)}>{children}</dd>
    </div>
  );
};
