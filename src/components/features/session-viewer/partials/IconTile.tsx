import * as stylex from '@stylexjs/stylex';

import { colors, radii } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface IconTileProps {
  readonly size: 'small' | 'large';
  readonly children: ReactNode;
}

const styles = stylex.create({
  tile: {
    placeItems: 'center',
    borderRadius: radii.md,
    backgroundColor: `color-mix(in oklab, ${colors.primary} 10%, transparent)`,
    color: colors.primary,
    display: 'grid',
    flexShrink: 0,
  },
  small: {
    height: '1.5rem',
    width: '1.5rem',
  },
  large: {
    height: '1.75rem',
    width: '1.75rem',
  },
});

export const IconTile: FC<IconTileProps> = ({ size, children }) => {
  return <span {...stylex.props(styles.tile, styles[size])}>{children}</span>;
};
