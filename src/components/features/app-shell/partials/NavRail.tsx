import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import {
  colors,
  fonts,
  motion as timing,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import {
  BubbleIcon,
  ChartIcon,
  controlTransition,
  PulseIcon,
  useReducedMotion,
} from '@ui/index';

import type { FC, ReactNode } from 'react';
import type { AppView } from '../../app-header';

export interface NavRailProps {
  readonly view: AppView;
  readonly onViewChange: (view: AppView) => void;
  // Findings waiting in Health, shown as a count on its icon.
  readonly flagged: number;
  readonly versionMark?: ReactNode;
}

interface Destination {
  readonly id: AppView;
  readonly labelKey: string;
  readonly icon: ReactNode;
}

const styles = stylex.create({
  rail: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    gap: '0.375rem',
    alignItems: 'center',
    paddingBlock: '0.75rem',
    borderInlineEndColor: colors.border,
    borderInlineEndStyle: 'solid',
    borderInlineEndWidth: '1px',
    width: '3.5rem',
    backgroundColor: colors.recess,
  },
  destination: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    width: '2.5rem',
    height: '2.5rem',
    color: {
      'default': colors.faint,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.foreground,
      },
    },
    boxShadow: {
      'default': null,
      ':focus-visible': `0 0 0 2px ${colors.ring}`,
    },
    transitionDuration: timing.fast,
    transitionProperty: 'color',
    transitionTimingFunction: timing.ease,
  },
  active: {
    color: {
      'default': colors.primary,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.foreground,
      },
    },
  },
  mark: {
    position: 'absolute',
    inset: 0,
    zIndex: -10,
    borderRadius: radii.lg,
    backgroundColor: colors.accent,
  },
  icon: {
    width: '1rem',
    height: '1rem',
  },
  badge: {
    position: 'absolute',
    insetInlineEnd: '0.125rem',
    top: '-0.125rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: '0.25rem',
    borderRadius: '9999px',
    minWidth: '1rem',
    fontFamily: fonts.mono,
    fontSize: textSizes.eyebrow,
    fontWeight: 600,
    color: colors.background,
    backgroundColor: colors.warn,
  },
  version: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
    height: '1.5rem',
  },
});

/*
 * Health sits last: it is where you go when something is wrong, not where you
 * work.
 */
const DESTINATIONS: readonly Destination[] = [
  {
    id: 'sessions',
    labelKey: 'navSessions',
    icon: <BubbleIcon {...stylex.props(styles.icon)} />,
  },
  {
    id: 'analytics',
    labelKey: 'navAnalytics',
    icon: <ChartIcon {...stylex.props(styles.icon)} />,
  },
  {
    id: 'health',
    labelKey: 'navHealth',
    icon: <PulseIcon {...stylex.props(styles.icon)} />,
  },
];

// Reduced motion gets the end state with no travel, same as Disclosure.
const INSTANT = { duration: 0 };

export const NavRail: FC<NavRailProps> = ({
  view,
  onViewChange,
  flagged,
  versionMark,
}) => {
  const { t } = useTranslation('common');
  const reduceMotion = useReducedMotion();

  // One for the whole rail: it moves from mark to mark.
  const tip = useTooltip({
    content: (id) => {
      return DESTINATIONS
        .filter((entry) => {
          return entry.id === id;
        })
        .map((entry) => {
          return t(entry.labelKey);
        });
    },
    placement: 'right',
  });

  return (
    <nav
      aria-label={t('navPrimary')}
      {...stylex.props(styles.rail)}
      data-nav-rail
    >
      {DESTINATIONS
        .map((destination) => {
          const active = view === destination.id;
          const label = t(destination.labelKey);

          return (
            <button
              key={destination.id}
              {...tip.controlFor(destination.id)}
              {...stylex.props(styles.destination, active && styles.active)}
              type="button"
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              data-nav-destination={destination.id}
              onClick={() => {
                onViewChange(destination.id);
              }}
            >
              {/* One mark for the whole rail, so it glides to the new view
                  rather than vanishing here and appearing there. */}
              {active && (
                <motion.span
                  {...stylex.props(styles.mark)}
                  layoutId="rail-active"
                  transition={reduceMotion ? INSTANT : controlTransition}
                />
              )}
              {destination.icon}
              {destination.id === 'health' && flagged > 0 && (
                <span
                  {...stylex.props(styles.badge)}
                  data-nav-badge
                >
                  {flagged}
                </span>
              )}
            </button>
          );
        })}

      {versionMark != null && (
        <span {...stylex.props(styles.version)}>{versionMark}</span>
      )}
      {tip.surface}
    </nav>
  );
};
