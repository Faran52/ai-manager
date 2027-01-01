import { Badge } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  colors,
  fonts,
  textSizes,
} from '@styles/tokens.stylex';

import type { PreservedKey } from '@services/settings/settingsService';
import type { FC } from 'react';

export interface KeyChipsProps {
  readonly keys: readonly PreservedKey[];
  // A line above the chips naming what they are, where the surrounding card does not.
  readonly label?: string | undefined;
}

const styles = stylex.create({
  chips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.25rem',
  },
  value: {
    maxWidth: '16rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    fontFamily: fonts.mono,
    opacity: 0.7,
  },
  labelled: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    gap: '0.375rem',
  },
  label: {
    fontSize: textSizes.body,
    color: colors.mutedForeground,
  },
});

// The keys a surface reports, as chips rather than one comma-joined string: a real
// Codex config names thirteen areas, which ran as an eleven-line mono paragraph.
export const KeyChips: FC<KeyChipsProps> = ({ keys, label }) => {
  const chips = (
    <div {...stylex.props(styles.chips)}>
      {keys
        .map((key) => {
          return (
            <Badge key={key.name}>
              {key.name}
              {key.value != null && key.value.length > 0 && (
                <span
                  dir="ltr"
                  title={key.value}
                  {...stylex.props(styles.value)}
                >
                  {key.value}
                </span>
              )}
            </Badge>
          );
        })}
    </div>
  );

  if (label == null) {
    return chips;
  }

  return (
    <div {...stylex.props(styles.labelled)}>
      <span {...stylex.props(styles.label)}>{label}</span>
      {chips}
    </div>
  );
};
