import { IconButton, useTooltip } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  motion,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { initialsOf } from '@utils/initialsUtils';

import { AgentMark, SidebarLeftIcon } from '@ui/index';

import type { AgentId } from '@config/agents';
import type { FC, ReactNode } from 'react';

export interface StripItem {
  readonly id: string;
  readonly label: string;
  // Set on a session, so its mark is the agent circle its open row already carries.
  readonly agent?: AgentId | undefined;
  readonly mark?: ReactNode;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

export interface CollapsedStripProps {
  readonly expandLabel: string;
  readonly listLabel: string;
  readonly items: readonly StripItem[];
  readonly onExpand: () => void;
}

const styles = stylex.create({
  strip: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    width: '100%',
    overflow: 'hidden',
  },
  head: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: '1px',
    height: '2.25rem',
  },
  icon: {
    width: '0.875rem',
    height: '0.875rem',
  },
  list: {
    flexBasis: '0%',
    flexGrow: 1,
    paddingBlock: '0.5rem',
    minHeight: 0,
    overflowY: 'auto',
  },
  item: {
    position: 'relative',
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '0.25rem',
    width: '100%',
    backgroundColor: {
      'default': null,
      ':hover': {
        'default': null,
        '@media (hover: hover)': `color-mix(in oklab, ${colors.accent} 60%, transparent)`,
      },
    },
    outlineStyle: {
      'default': null,
      ':focus-visible': 'none',
    },
    boxShadow: {
      'default': null,
      ':focus-visible': `0 0 0 2px ${colors.ring}`,
    },
    transitionDuration: motion.fast,
    transitionProperty: 'background-color',
    transitionTimingFunction: motion.ease,
  },
  selected: {
    backgroundColor: {
      'default': colors.accent,
      ':hover': {
        'default': null,
        '@media (hover: hover)': `color-mix(in oklab, ${colors.accent} 60%, transparent)`,
      },
    },
  },
  bar: {
    position: 'absolute',
    insetBlock: '0.25rem',
    insetInlineStart: 0,
    borderEndEndRadius: '9999px',
    borderStartEndRadius: '9999px',
    width: '0.125rem',
    backgroundColor: colors.primary,
  },
  mark: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    width: '2rem',
    height: '2rem',
    fontSize: textSizes.figure,
    fontWeight: 600,
    color: colors.mutedForeground,
    backgroundColor: colors.muted,
  },
});

// A session folds to the agent circle its open row carries; a project with no
// agent folds to a square of the first letters of its folder name.
const projectMark = (item: StripItem): ReactNode => {
  return item.mark ?? initialsOf(item.label);
};

// A column collapsed to its marks rather than hidden: one that vanishes lies about
// what is there. The selection bar stays on the mark, so you can still move.
export const CollapsedStrip: FC<CollapsedStripProps> = ({
  expandLabel,
  listLabel,
  items,
  onExpand,
}) => {
  const tip = useTooltip({
    content: (id) => {
      return items
        .find((item) => {
          return item.id === id;
        })?.label;
    },
  });

  return (
    <div {...stylex.props(styles.strip)}>
      <div {...stylex.props(styles.head)}>
        <IconButton
          label={expandLabel}
          onClick={onExpand}
          size="sm"
        >
          <SidebarLeftIcon {...stylex.props(styles.icon)} />
        </IconButton>
      </div>
      <ul aria-label={listLabel} {...stylex.props(styles.list)}>
        {items
          .map((item) => {
            return (
              <li key={item.id}>
                <button
                  {...tip.controlFor(item.id)}
                  type="button"
                  aria-label={item.label}
                  aria-current={item.selected}
                  onClick={item.onSelect}
                  {...stylex.props(styles.item, item.selected && styles.selected)}
                >
                  {item.selected && <span aria-hidden="true" {...stylex.props(styles.bar)} />}
                  {item.agent == null
                    ? <span {...stylex.props(styles.mark)}>{projectMark(item)}</span>
                    : <AgentMark agent={item.agent} />}
                </button>
              </li>
            );
          })}
      </ul>
      {tip.surface}
    </div>
  );
};
