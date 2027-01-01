import { useTooltip } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  motion,
  radii,
} from '@styles/tokens.stylex';

import { ChevronDownIcon } from '@ui/index';

import type { FC } from 'react';

export interface ThreadToggleProps {
  readonly threadKey: string;
  readonly open: boolean;
  readonly label: string;
  readonly onToggle: (threadKey: string) => void;
}

const styles = stylex.create({
  // Above the title button's stretched click target, which would swallow its clicks.
  toggle: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.xs,
    marginInlineStart: 'auto',
    outlineColor: {
      'default': null,
      ':focus-visible': colors.ring,
    },
    outlineOffset: {
      'default': null,
      ':focus-visible': '1px',
    },
    outlineStyle: {
      'default': null,
      ':focus-visible': 'solid',
    },
    outlineWidth: {
      'default': null,
      ':focus-visible': '2px',
    },
    color: {
      'default': colors.mutedForeground,
      ':hover': colors.foreground,
    },
    backgroundColor: {
      'default': `color-mix(in srgb, ${colors.muted} 55%, transparent)`,
      ':hover': colors.accent,
    },
    transitionDuration: motion.fast,
    transitionProperty: 'color, background-color',
    transitionTimingFunction: motion.ease,
    width: '1rem',
    height: '1rem',
  },
  chevron: {
    transitionDuration: motion.fast,
    transitionProperty: 'rotate',
    transitionTimingFunction: motion.ease,
    width: '0.75rem',
    height: '0.75rem',
  },
  shut: {
    rotate: '-90deg',
  },
});

export const ThreadToggle: FC<ThreadToggleProps> = ({
  threadKey,
  open,
  label,
  onToggle,
}) => {
  const { control, surface } = useTooltip({ content: label });

  return (
    <>
      <button
        {...control}
        type="button"
        aria-expanded={open}
        aria-label={label}
        data-thread-toggle={threadKey}
        onClick={() => {
          onToggle(threadKey);
        }}
        {...stylex.props(styles.toggle)}
      >
        <ChevronDownIcon {...stylex.props(styles.chevron, !open && styles.shut)} />
      </button>
      {surface}
    </>
  );
};
