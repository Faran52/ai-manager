import * as stylex from '@stylexjs/stylex';

import { colors, radii } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface JumpRowProps {
  readonly children: ReactNode;
  readonly label?: string | undefined;
  readonly stacked?: boolean;
  readonly onJump: () => void;
}

const styles = stylex.create({
  row: {
    borderRadius: radii.md,
    outlineColor: { 'default': null, ':focus-visible': colors.ring },
    outlineStyle: { 'default': null, ':focus-visible': 'solid' },
    outlineWidth: { 'default': null, ':focus-visible': '2px' },
    paddingBlock: '0.375rem',
    paddingInline: '0.625rem',
    backgroundColor: {
      'default': null,
      ':hover': { 'default': null, '@media (hover: hover)': colors.accent },
    },
    textAlign: 'start',
    width: '100%',
  },
  line: {
    gap: '0.625rem',
    display: 'flex',
  },
  stack: {
    display: 'grid',
  },
});

export const JumpRow: FC<JumpRowProps> = ({
  children,
  label,
  stacked = false,
  onJump,
}) => {
  return (
    <button
      type="button"
      {...stylex.props(styles.row, stacked ? styles.stack : styles.line)}
      aria-label={label}
      onClick={onJump}
    >
      {children}
    </button>
  );
};
