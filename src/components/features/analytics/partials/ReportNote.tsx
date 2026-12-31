import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface ReportNoteProps {
  readonly children: ReactNode;
}

const styles = stylex.create({
  note: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

export const ReportNote: FC<ReportNoteProps> = ({ children }) => {
  return <p {...stylex.props(styles.note)}>{children}</p>;
};
