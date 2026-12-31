import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import type { FC, ReactNode } from 'react';

export interface SettingRowProps {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly children?: ReactNode;
}

const styles = stylex.create({
  row: {
    display: 'flex',
    gap: '1rem',
    alignItems: 'center',
    paddingBlock: '0.5rem',
    paddingInlineEnd: '1rem',
    borderBottomColor: colors.border,
    borderBottomStyle: 'solid',
    borderBottomWidth: {
      'default': '1px',
      ':last-child': 0,
    },
    minHeight: '2.75rem',
  },
  text: {
    flexBasis: '0%',
    flexGrow: 1,
    minWidth: 0,
  },
  label: {
    fontSize: textSizes.ui,
    color: colors.foreground,
  },
  hint: {
    marginTop: '0.125rem',
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

// One line of a group: a name on the left, its control or its figure on the right.
export const SettingRow: FC<SettingRowProps> = ({
  label,
  hint,
  children,
}) => {
  return (
    <div {...stylex.props(styles.row)}>
      <div {...stylex.props(styles.text)}>
        <p {...stylex.props(styles.label)}>{label}</p>
        {hint != null && <p {...stylex.props(styles.hint)}>{hint}</p>}
      </div>
      {children}
    </div>
  );
};
