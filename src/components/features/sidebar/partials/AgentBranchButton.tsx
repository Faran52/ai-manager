import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  motion,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { AgentDot } from '@ui/index';

import type { AgentId } from '@config/agents';
import type { FC } from 'react';

export interface AgentBranchButtonProps {
  readonly agent: AgentId;
  readonly profile?: string | undefined;
  // Found again by the context menu, on the path of its event.
  readonly branch?: string | undefined;
  readonly label: string;
  // The branch a worktree row belongs to, beside the agent that read it.
  readonly worktree?: string | undefined;
  readonly count: number;
  readonly selected: boolean;
  readonly spokenName: string;
  readonly title?: string | undefined;
  readonly onSelect: () => void;
}

const styles = stylex.create({
  button: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
    borderRadius: radii.md,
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
    paddingBlock: '0.3125rem',
    paddingInline: '0.625rem',
    color: colors.foreground2,
    fontSize: textSizes.body,
    backgroundColor: {
      'default': null,
      ':hover': `color-mix(in srgb, ${colors.accent} 55%, transparent)`,
    },
    transitionDuration: motion.fast,
    transitionProperty: 'background-color',
    transitionTimingFunction: motion.ease,
    minWidth: 0,
  },
  selected: {
    color: colors.foreground,
    fontWeight: 600,
    backgroundColor: `color-mix(in srgb, ${colors.primary} 18%, transparent)`,
  },
  name: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  worktree: {
    overflow: 'hidden',
    color: colors.mutedForeground,
    fontFamily: fonts.mono,
    fontSize: textSizes.eyebrow,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  count: {
    flexShrink: 0,
    marginInlineStart: 'auto',
    color: colors.mutedForeground,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'center',
    minWidth: '1.75rem',
  },
});

export const AgentBranchButton: FC<AgentBranchButtonProps> = ({
  agent,
  profile,
  branch,
  label,
  worktree,
  count,
  selected,
  spokenName,
  title,
  onSelect,
}) => {
  return (
    <button
      type="button"
      data-agent={agent}
      data-profile={profile}
      data-branch={branch}
      data-selected={selected}
      aria-pressed={selected}
      aria-label={spokenName}
      title={title}
      onClick={onSelect}
      {...stylex.props(styles.button, selected && styles.selected)}
    >
      <AgentDot agent={agent} />
      <span {...stylex.props(styles.name)}>{label}</span>
      {worktree != null && <span {...stylex.props(styles.worktree)}>{worktree}</span>}
      <span {...stylex.props(styles.count)}>{count}</span>
    </button>
  );
};
