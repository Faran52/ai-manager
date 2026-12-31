import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import {
  colors,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { formatDay } from '@lib/utils/dayUtils';
import { maxOf } from '@utils/arrayUtils';
import { formatTokens } from '@utils/formatUtils';

import {
  MOTION_STAGGER,
  riseTransition,
} from '@ui/index';

import { HEATMAP_LEVELS } from '../constants';
import {
  levelFor,
  monthsOf,
  weeksTo,
} from '../utils/heatmapUtils';

import type { DayActivity } from '@services/stats/statsService';
import type { ComponentProps, FC } from 'react';

export interface ActivityHeatmapProps {
  readonly activity: readonly DayActivity[];
  readonly today: string;
}

// Seven rows, keyed by weekday so the grid never keys on an array index. Monday,
// Wednesday and Friday carry a label; naming every row leaves no room for the grid.
const ROW_KEYS = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
] as const;
const ROW_LABEL: Partial<Record<(typeof ROW_KEYS)[number], string>> = {
  mon: 'weekdayMon',
  wed: 'weekdayWed',
  fri: 'weekdayFri',
};

const styles = stylex.create({
  plot: {
    display: 'flex',
    gap: '0.5rem',
    overflowX: 'auto',
  },
  weekdays: {
    display: 'grid',
    flexShrink: 0,
    gap: '0.25rem',
    gridAutoRows: '0.8125rem',
    paddingBlockStart: '1rem',
  },
  weekday: {
    display: 'flex',
    alignItems: 'center',
    fontSize: textSizes.figure,
    lineHeight: 1,
    color: colors.mutedForeground,
  },
  months: {
    display: 'flex',
    gap: '0.625rem',
  },
  month: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  monthName: {
    height: '0.75rem',
    fontSize: textSizes.figure,
    lineHeight: 1,
    color: colors.mutedForeground,
  },
  weeks: {
    display: 'flex',
    gap: '0.25rem',
  },
  week: {
    display: 'grid',
    gap: '0.25rem',
  },
  cell: {
    borderRadius: radii.sm,
    width: '0.8125rem',
    height: '0.8125rem',
  },
  legend: {
    display: 'flex',
    gap: '0.25rem',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBlockStart: '0.75rem',
    fontSize: textSizes.figure,
    color: colors.mutedForeground,
  },
  swatch: {
    borderRadius: radii.sm,
    width: '0.75rem',
    height: '0.75rem',
  },
  idle: {
    backgroundColor: colors.recess,
  },
  light: {
    backgroundColor: `color-mix(in oklab, ${colors.primary} 40%, transparent)`,
  },
  medium: {
    backgroundColor: `color-mix(in oklab, ${colors.primary} 70%, transparent)`,
  },
  heaviest: {
    backgroundColor: colors.primary,
  },
});

// One wash per heatmap level, for the cells and the legend alike.
const washes = [
  styles.idle,
  styles.light,
  styles.medium,
  styles.heaviest,
] as const;

export const ActivityHeatmap: FC<ActivityHeatmapProps> = ({ activity, today }) => {
  const { t, i18n } = useTranslation('analytics');
  const peak = maxOf(activity, (day) => {
    return day.tokens;
  });
  const months = monthsOf(weeksTo(activity, today, i18n.language));

  const tokensOn = new Map<string, number>();

  activity
    .forEach((day) => {
      tokensOn.set(day.date, day.tokens);
    });

  // One for the whole grid: a year of days would otherwise be a year of tooltips.
  const tip = useTooltip({
    content: (date) => {
      return t('heatmapDay', {
        date: formatDay(date, i18n.language),
        tokens: formatTokens(tokensOn.get(date) ?? 0),
      });
    },
    openDelay: 0,
  });

  return (
    <div>
      <div {...stylex.props(styles.plot)} data-activity-heatmap>
        <div {...stylex.props(styles.weekdays)}>
          {ROW_KEYS
            .map((weekday) => {
              const label = ROW_LABEL[weekday];

              return (
                <span
                  key={weekday}
                  {...stylex.props(styles.weekday)}
                >
                  {label == null ? '' : t(label)}
                </span>
              );
            })}
        </div>

        <div
          {...stylex.props(styles.months)}
          role="img"
          aria-label={t('dailyHeatmap')}
        >
          {months
            .map((month, index) => {
              const initial: ComponentProps<typeof motion.div>['initial'] = {
                opacity: 0,
                y: 4,
              };
              const animate: ComponentProps<typeof motion.div>['animate'] = {
                opacity: 1,
                y: 0,
              };
              const transition: ComponentProps<typeof motion.div>['transition'] = {
                ...riseTransition,
                delay: index * MOTION_STAGGER,
              };
              return (
                <motion.div
                  key={month.key}
                  {...stylex.props(styles.month)}
                  data-heatmap-month={month.label}
                  /*
                 * A month at a time, not a day: staggering 365 cells would
                 * mount 365 animations to sweep a grid that reads as columns.
                 */
                  initial={initial}
                  animate={animate}
                  transition={transition}
                >
                  <span {...stylex.props(styles.monthName)}>
                    {month.label}
                  </span>
                  <div {...stylex.props(styles.weeks)}>
                    {month.weeks
                      .map((week) => {
                        return (
                          <div key={week.key} {...stylex.props(styles.week)}>
                            {week.days
                              .map((day) => {
                                const level = levelFor(day.tokens, peak);
                                return (
                                  <span
                                    key={day.date}
                                    {...tip.controlFor(day.date)}
                                    data-date={day.date}
                                    data-level={String(level)}
                                    {...stylex.props(styles.cell, washes[level])}
                                  />
                                );
                              })}
                          </div>
                        );
                      })}
                  </div>
                </motion.div>
              );
            })}
        </div>
        {tip.surface}
      </div>

      <div {...stylex.props(styles.legend)}>
        <span>{t('heatmapLess')}</span>
        {HEATMAP_LEVELS
          .map((level) => {
            return (
              <span
                key={level}
                data-level={String(level)}
                {...stylex.props(styles.swatch, washes[level])}
              />
            );
          })}
        <span>{t('heatmapMore')}</span>
      </div>
    </div>
  );
};
