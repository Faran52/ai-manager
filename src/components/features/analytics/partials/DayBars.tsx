import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';
import { motion } from 'motion/react';

import { daysBefore, formatDay } from '@lib/utils/dayUtils';
import { formatTokens, PERCENT } from '@lib/utils/formatUtils';
import { maxOf } from '@utils/arrayUtils';

import { fillTransition } from '@ui/index';

import { daysTo } from '../utils/heatmapUtils';

import type { DayActivity } from '@services/stats/statsService';
import type { FC } from 'react';

export interface DayBarsProps {
  readonly activity: readonly DayActivity[];
  readonly today: string;
  readonly days: number;
}

export const DayBars: FC<DayBarsProps> = ({
  activity,
  today,
  days,
}) => {
  const { t, i18n } = useTranslation('analytics');
  const shown = daysTo(activity, today, days);
  const peak = maxOf(shown, (day) => {
    return day.tokens;
  });
  const ends = [daysBefore(today, days - 1), today];
  const tokensOn = new Map(activity
    .map((day) => {
      const pair = [day.date, day.tokens] as const;
      return pair;
    }));
  const tip = useTooltip({
    content: (date) => {
      return t('heatmapDay', {
        date: formatDay(date, i18n.language),
        tokens: formatTokens(tokensOn.get(date) ?? 0),
      });
    },
    openDelay: 0,
  });
  const initial = { scaleY: 0 };
  const animate = { scaleY: 1 };

  return (
    <div className="grid gap-1.5">
      <div
        className="flex h-32 gap-0.5 border-b border-border"
        role="img"
        aria-label={t('dailyHeatmap')}
        data-day-bars
      >
        {shown
          .map((day) => {
            const height = peak === 0 ? 0 : (day.tokens / peak) * PERCENT;
            const style = { height: `${String(height)}%` };
            return (
              <span
                key={day.date}
                {...tip.controlFor(day.date)}
                className="flex h-full flex-1 items-end justify-center"
                data-date={day.date}
              >
                <motion.span
                  className="
                    w-full max-w-6 origin-bottom rounded-t-sm bg-primary
                  "
                  style={style}
                  initial={initial}
                  animate={animate}
                  transition={fillTransition}
                />
              </span>
            );
          })}
        {tip.surface}
      </div>
      <div className="flex justify-between text-figure text-muted-foreground">
        {ends
          .map((day) => {
            return <span key={day}>{formatDay(day, i18n.language)}</span>;
          })}
      </div>
    </div>
  );
};
