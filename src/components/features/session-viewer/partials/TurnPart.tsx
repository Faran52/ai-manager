import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface TurnPartProps {
  readonly quiet?: boolean;
  readonly children: ReactNode;
}

const styles = stylex.create({
  // A margin and not a gap: it collapses with the one of a code block at the edge of the text.
  part: {
    marginBottom: { 'default': '0.5rem', ':last-child': 0 },
  },
  quiet: {
    color: colors.mutedForeground,
  },
});

export const TurnPart: FC<TurnPartProps> = ({ quiet = false, children }) => {
  return <div {...stylex.props(styles.part, quiet && styles.quiet)}>{children}</div>;
};
