import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { InfoIcon } from '@ui/index';

import type { SystemTurnEntry } from '@services/history/historyService';
import type { FC } from 'react';

export interface SystemNoticeProps {
  readonly entry: SystemTurnEntry;
}

const styles = stylex.create({
  notice: {
    gap: '0.5rem',
    alignItems: 'center',
    color: colors.dim,
    display: 'flex',
    fontSize: textSizes.figure,
    paddingInlineStart: '2.25rem',
  },
  icon: {
    flexShrink: 0,
    width: '0.75rem',
    height: '0.75rem',
  },
  text: {
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
});

export const SystemNotice: FC<SystemNoticeProps> = ({ entry }) => {
  return (
    <div
      data-system-notice
      data-timestamp={entry.timestamp}
      {...stylex.props(styles.notice)}
    >
      <InfoIcon {...stylex.props(styles.icon)} />
      <span {...stylex.props(styles.text)}>{entry.text}</span>
    </div>
  );
};
