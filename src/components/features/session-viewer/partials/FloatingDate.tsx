import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { colors, textSizes } from '@styles/tokens.stylex';

import { formatDayLabel } from '@utils/formatUtils';

import type { FC } from 'react';

export interface FloatingDateProps {
  // Zero when a separator is already on screen naming the day, so nothing floats.
  readonly timestampMs: number;
  readonly nowMs: number;
}

const styles = stylex.create({
  strip: {
    position: 'sticky',
    top: 0,
    zIndex: 10,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    height: 0,
    pointerEvents: 'none',
  },
  day: {
    paddingBlock: '0.125rem',
    paddingInline: '0.625rem',
    fontSize: textSizes.figure,
    fontWeight: 500,
    color: colors.mutedForeground,
    backgroundColor: `color-mix(in oklab, ${colors.card} 90%, transparent)`,
    borderColor: colors.border,
    borderStyle: 'solid',
    borderWidth: '1px',
    borderRadius: '9999px',
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    backdropFilter: 'blur(8px)',
  },
});

export const FloatingDate: FC<FloatingDateProps> = ({ timestampMs, nowMs }) => {
  const { i18n } = useTranslation('session');

  if (timestampMs === 0) {
    return null;
  }

  return (
    /* Zero height: the pill floats over the transcript rather than sitting in
       it, so the rows below keep their offset whether or not it is showing. */
    <div {...stylex.props(styles.strip)}>
      <span
        {...stylex.props(styles.day)}
        data-floating-date
      >
        {formatDayLabel(timestampMs, nowMs, i18n.language)}
      </span>
    </div>
  );
};
