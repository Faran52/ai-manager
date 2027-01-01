import * as stylex from '@stylexjs/stylex';

import type { FC, ReactNode } from 'react';

export interface ScreenReaderTextProps {
  // Set on text that arrives later and has to be announced.
  readonly role?: 'status';
  readonly children: ReactNode;
}

const styles = stylex.create({
  text: {
    position: 'absolute',
    margin: '-1px',
    width: '1px',
    height: '1px',
    whiteSpace: 'nowrap',
    clipPath: 'inset(50%)',
    overflow: 'hidden',
  },
});

export const ScreenReaderText: FC<ScreenReaderTextProps> = ({ role, children }) => {
  return <span role={role} {...stylex.props(styles.text)}>{children}</span>;
};
