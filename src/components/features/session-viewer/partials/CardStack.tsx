import * as stylex from '@stylexjs/stylex';

import type { FC, ReactNode } from 'react';

export interface CardStackProps {
  readonly children: ReactNode;
}

const styles = stylex.create({
  stack: {
    gap: '0.5rem',
    display: 'flex',
    flexDirection: 'column',
  },
});

export const CardStack: FC<CardStackProps> = ({ children }) => {
  return <div {...stylex.props(styles.stack)}>{children}</div>;
};
