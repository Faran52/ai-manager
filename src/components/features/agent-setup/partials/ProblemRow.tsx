import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface ProblemRowProps {
  readonly title: string;
  readonly detail: string;
  readonly action?: ReactNode;
}

const styles = stylex.create({
  row: {
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    paddingBlock: '0.75rem',
    paddingInline: '1rem',
    borderBlockStartColor: colors.hair,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: '1px',
  },
  reason: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    fontSize: textSizes.ui,
  },
  detail: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
    overflowWrap: 'anywhere',
    textAlign: '-webkit-match-parent',
  },
});

export const ProblemRow: FC<ProblemRowProps> = ({
  title,
  detail,
  action,
}) => {
  return (
    <li
      {...stylex.props(styles.row)}
      data-problem
    >
      <div {...stylex.props(styles.reason)}>
        <p {...stylex.props(styles.title)}>{title}</p>
        <p
          {...stylex.props(styles.detail)}
          dir="auto"
        >
          {detail}
        </p>
      </div>
      {action}
    </li>
  );
};
