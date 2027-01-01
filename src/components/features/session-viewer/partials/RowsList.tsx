import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import type { ToolInputRow } from '@services/history/historyService';
import type { FC } from 'react';

export interface RowsListProps {
  readonly rows: readonly ToolInputRow[];
}

const styles = stylex.create({
  list: {
    fontSize: textSizes.body,
  },
  row: {
    gap: '0.5rem',
    display: 'flex',
    marginBottom: { 'default': '0.25rem', ':last-child': 0 },
  },
  label: {
    color: colors.dim,
    flexShrink: 0,
  },
  value: {
    color: colors.foreground2,
    fontFamily: fonts.mono,
    wordBreak: 'break-all',
    minWidth: 0,
  },
});

export const RowsList: FC<RowsListProps> = ({ rows }) => {
  return (
    <dl data-rows-list {...stylex.props(styles.list)}>
      {rows
        .map((row, index) => {
          return (
            <div key={`${row.label}-${String(index)}`} {...stylex.props(styles.row)}>
              <dt {...stylex.props(styles.label)}>{row.label}</dt>
              <dd {...stylex.props(styles.value)}>
                {row.value}
              </dd>
            </div>
          );
        })}
    </dl>
  );
};
