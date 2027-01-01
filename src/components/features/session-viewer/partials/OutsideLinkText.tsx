import * as stylex from '@stylexjs/stylex';

import { OpenExternalIcon } from '@ui/index';

import type { FC } from 'react';

export interface OutsideLinkTextProps {
  readonly text: string;
}

const styles = stylex.create({
  text: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  icon: {
    flexShrink: 0,
    height: '0.75rem',
    width: '0.75rem',
  },
});

export const OutsideLinkText: FC<OutsideLinkTextProps> = ({ text }) => {
  return (
    <>
      <span {...stylex.props(styles.text)}>{text}</span>
      <OpenExternalIcon {...stylex.props(styles.icon)} />
    </>
  );
};
