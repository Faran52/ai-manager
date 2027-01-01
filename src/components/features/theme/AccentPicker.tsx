import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';

import { colors, motion } from '@styles/tokens.stylex';

import { ScreenReaderText } from '@ui/index';

import {
  type AccentName,
  accentNames,
  DEFAULT_CUSTOM_ACCENT,
  isAccentName,
  useAccent,
} from './hooks/useAccent';

import type { FC } from 'react';

// Keys, not text, the map lives outside the component where t is unavailable.
const LABEL_KEYS: Record<AccentName, string> = {
  cobalt: 'accentCobalt',
  iris: 'accentIris',
  amber: 'accentAmber',
  rose: 'accentRose',
  lime: 'accentLime',
  sky: 'accentSky',
};

/*
 * A swatch is already a colour, so selection can be neither a fill nor a border
 * without changing what is shown. It takes a ring, same as a selected session.
 */
const FOCUS_RING = `0 0 0 2px ${colors.card}, 0 0 0 4px ${colors.ring}`;

const styles = stylex.create({
  row: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },
  swatch: {
    borderColor: colors.border,
    borderRadius: '9999px',
    borderStyle: 'solid',
    borderWidth: '1px',
    width: '1.25rem',
    height: '1.25rem',
    boxShadow: {
      'default': null,
      ':focus-visible': FOCUS_RING,
    },
    transitionDuration: motion.fast,
    transitionProperty: 'box-shadow',
    transitionTimingFunction: motion.ease,
  },
  selected: {
    boxShadow: {
      'default': `0 0 0 2px ${colors.card}, 0 0 0 4px ${colors.foreground}`,
      ':focus-visible': FOCUS_RING,
    },
  },
  named: {
    backgroundColor: colors.primary,
  },
  picker: {
    position: 'relative',
    cursor: 'pointer',
  },
  filled: (backgroundColor: string | null) => ({
    backgroundColor,
  }),
  wheel: {
    position: 'absolute',
    inset: 0,
    borderRadius: '9999px',
    backgroundImage: 'var(--accent-wheel)',
  },
  input: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    cursor: 'pointer',
  },
});

export const AccentPicker: FC = () => {
  const { t } = useTranslation('common');
  const { accent, setAccent } = useAccent();
  const custom = isAccentName(accent) ? DEFAULT_CUSTOM_ACCENT : accent;
  const filled = styles.filled(isAccentName(accent) ? null : accent);

  return (
    <div {...stylex.props(styles.row)}>
      {accentNames
        .map((name) => {
          return (
            <button
              key={name}
              type="button"
              data-accent={name}
              aria-label={t(LABEL_KEYS[name])}
              aria-pressed={accent === name}
              {...stylex.props(styles.swatch, styles.named, accent === name && styles.selected)}
              onClick={() => {
                setAccent(name);
              }}
            />
          );
        })}
      {/*
        * The seventh swatch is the OS colour picker: a native control, so recent
        * colours and accessibility come from the system.
        */}
      <label
        {...stylex.props(
          styles.swatch,
          styles.picker,
          !isAccentName(accent) && styles.selected,
          filled,
        )}
      >
        <ScreenReaderText>{t('accentCustom')}</ScreenReaderText>
        {isAccentName(accent) && (
          <span
            aria-hidden
            {...stylex.props(styles.wheel)}
          />
        )}
        <input
          type="color"
          value={custom}
          {...stylex.props(styles.input)}
          onChange={(event) => {
            setAccent(event.target.value);
          }}
        />
      </label>
    </div>
  );
};
