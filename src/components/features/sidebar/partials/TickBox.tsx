import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import { CheckIcon, MinusIcon } from '@ui/index';

import type { FC, MouseEvent } from 'react';
import type { TickState } from '../hooks/useSessionSelection';

export interface TickBoxProps {
  readonly state: TickState;
  readonly label: string;
  readonly onToggle: (event: MouseEvent) => void;
  // Out of the tab order where the row beside it already answers the keyboard.
  readonly pointerOnly?: boolean;
  // Seen only while the row or heading around it is pointed at or focused.
  readonly quiet?: boolean;
}

const styles = stylex.create({
  box: {
    position: 'relative',
    zIndex: 1,
    display: 'grid',
    flexShrink: 0,
    gridColumnStart: 1,
    gridRowStart: 1,
    placeItems: 'center',
    borderColor: colors.mutedForeground,
    borderRadius: '0.3125rem',
    borderStyle: 'solid',
    borderWidth: '1.5px',
    outlineColor: {
      'default': null,
      ':focus-visible': colors.ring,
    },
    outlineOffset: {
      'default': null,
      ':focus-visible': '2px',
    },
    outlineStyle: {
      'default': null,
      ':focus-visible': 'solid',
    },
    outlineWidth: {
      'default': null,
      ':focus-visible': '2px',
    },
    color: 'transparent',
    width: '1.125rem',
    height: '1.125rem',
  },
  ticked: {
    borderColor: colors.primary,
    color: colors.primaryForeground,
    backgroundColor: colors.primary,
  },
  quiet: {
    opacity: {
      default: 0,
      [stylex.when.ancestor(':focus-within')]: 1,
      [stylex.when.ancestor(':hover')]: 1,
    },
  },
  mark: {
    width: '0.75rem',
    height: '0.75rem',
  },
});

export const TickBox: FC<TickBoxProps> = ({
  state,
  label,
  onToggle,
  pointerOnly = false,
  quiet = false,
}) => {
  const Mark = state === 'mixed' ? MinusIcon : CheckIcon;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      tabIndex={pointerOnly ? -1 : undefined}
      onClick={onToggle}
      {...stylex.props(styles.box, state !== false && styles.ticked, quiet && styles.quiet)}
    >
      <Mark {...stylex.props(styles.mark)} />
    </button>
  );
};
