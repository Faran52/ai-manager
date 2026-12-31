import * as stylex from '@stylexjs/stylex';

import { colors, radii } from '@styles/tokens.stylex';

import { CloseIcon } from '@ui/index';

import type { FC } from 'react';

export interface RemoveButtonProps {
  readonly label: string;
  readonly compact?: boolean;
  readonly onRemove: () => void;
}

const styles = stylex.create({
  button: {
    padding: '0.25rem',
    borderRadius: radii.sm,
    color: {
      'default': colors.mutedForeground,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.destructive,
      },
    },
    backgroundColor: {
      'default': null,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.accent,
      },
    },
  },
  compact: {
    padding: '0.125rem',
  },
  icon: {
    width: '0.75rem',
    height: '0.75rem',
  },
});

export const RemoveButton: FC<RemoveButtonProps> = ({
  label,
  compact = false,
  onRemove,
}) => {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onRemove}
      {...stylex.props(styles.button, compact && styles.compact)}
    >
      <CloseIcon {...stylex.props(styles.icon)} />
    </button>
  );
};
