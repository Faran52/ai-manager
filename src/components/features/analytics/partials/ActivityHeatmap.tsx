import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';
import { motion } from 'motion/react';

import { formatDay } from '@lib/utils/dayUtils';
import { maxOf } from '@utils/arrayUtils';
import { formatTokens } from '@utils/formatUtils';

import {
  MOTION_STAGGER,
  riseTransition,
} from '@ui/index';

import { WASH_SCALE } from '../constants';
import {
  levelClass,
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
      <div className="flex gap-2 overflow-x-auto" data-activity-heatmap>
        <div className="grid shrink-0 auto-rows-3.25 gap-1 pt-4">
          {ROW_KEYS
            .map((weekday) => {
              const label = ROW_LABEL[weekday];

              return (
                <span
                  key={weekday}
                  className="
                    flex items-center text-figure leading-none
                    text-muted-foreground
                  "
                >
                  {label == null ? '' : t(label)}
                </span>
              );
            })}
        </div>

        <div
          className="flex gap-2.5"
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
                  className="flex flex-col gap-1"
                  data-heatmap-month={month.label}
                  /*
                 * A month at a time, not a day: staggering 365 cells would
                 * mount 365 animations to sweep a grid that reads as columns.
                 */
                  initial={initial}
                  animate={animate}
                  transition={transition}
                >
                  <span className="
                    h-3 text-figure leading-none text-muted-foreground
                  "
                  >
                    {month.label}
                  </span>
                  <div className="flex gap-1">
                    {month.weeks
                      .map((week) => {
                        return (
                          <div key={week.key} className="grid gap-1">
                            {week.days
                              .map((day) => {
                                const level = levelFor(day.tokens, peak);
                                return (
                                  <span
                                    key={day.date}
                                    {...tip.controlFor(day.date)}
                                    data-date={day.date}
                                    data-level={String(level)}
                                    className={`
                                      size-3.25 rounded-sm
                                      ${levelClass(day.tokens, peak)}
                                    `}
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

      <div className="
        mt-3 flex items-center justify-end gap-1 text-figure
        text-muted-foreground
      "
      >
        <span>{t('heatmapLess')}</span>
        {WASH_SCALE
          .map((wash) => {
            return (
              <span
                key={wash}
                className={`
                  size-3 rounded-sm
                  ${wash}
                `}
              />
            );
          })}
        <span>{t('heatmapMore')}</span>
      </div>
    </div>
  );
};
