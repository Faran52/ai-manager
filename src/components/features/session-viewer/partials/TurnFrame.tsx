import * as stylex from '@stylexjs/stylex';

import { colors } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface TurnFrameProps {
  readonly speaker: 'user' | 'assistant';
  readonly children: ReactNode;
}

const styles = stylex.create({
  turn: {
    position: 'relative',
  },
  ownTurn: {
    display: 'flex',
    justifyContent: 'flex-end',
  },
  body: {
    minWidth: 0,
  },
  bubble: {
    borderRadius: '1rem',
    paddingBlock: '0.625rem',
    paddingInline: '1rem',
    backgroundColor: colors.muted,
    maxWidth: '85%',
  },
});

const turnMarker = stylex.defaultMarker();

// What you wrote sits in a bubble at the end edge; a reply runs plain down the column.
export const TurnFrame: FC<TurnFrameProps> = ({ speaker, children }) => {
  const own = speaker === 'user';

  return (
    <div
      data-turn-frame={speaker}
      {...stylex.props(styles.turn, own && styles.ownTurn, turnMarker)}
    >
      <div {...stylex.props(styles.body, own && styles.bubble)}>
        {children}
      </div>
    </div>
  );
};
