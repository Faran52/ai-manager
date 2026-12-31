import {
  type FC,
  type ReactNode,
  useId,
} from 'react';

import { Card } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

export interface SettingGroupProps {
  readonly title: string;
  readonly children: ReactNode;
}

const styles = stylex.create({
  group: {
    display: 'grid',
    gap: '0.5rem',
  },
  title: {
    paddingInline: '0.25rem',
    fontSize: textSizes.ui,
    fontWeight: 600,
    color: colors.foreground,
  },
  rows: {
    marginBlock: '-1rem',
    marginInlineEnd: '-1rem',
  },
});

// Rows that belong together, on one card under one name.
export const SettingGroup: FC<SettingGroupProps> = ({ title, children }) => {
  const id = useId();

  return (
    <section aria-labelledby={id} {...stylex.props(styles.group)}>
      <h3 id={id} {...stylex.props(styles.title)}>{title}</h3>
      <Card>
        {/* The card pads all four sides; the rules between rows run to its far edge. */}
        <div {...stylex.props(styles.rows)}>{children}</div>
      </Card>
    </section>
  );
};
