import { useTranslation } from 'react-i18next';

import { useTooltip } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import {
  colors,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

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

const styles = stylex.create({
  chart: {
    display: 'grid',
    gap: '0.375rem',
  },
  bars: {
    display: 'flex',
    gap: '0.125rem',
    borderBlockEndColor: colors.border,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: '1px',
    height: '8rem',
  },
  day: {
    display: 'flex',
    flexBasis: '0%',
    flexGrow: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
    height: '100%',
  },
  bar: {
    borderStartEndRadius: radii.sm,
    borderStartStartRadius: radii.sm,
    width: '100%',
    minHeight: '0.25rem',
    maxWidth: '1.5rem',
    backgroundColor: colors.primary,
    transformOrigin: 'bottom',
  },
  idle: {
    backgroundColor: `color-mix(in oklab, ${colors.mutedForeground} 35%, transparent)`,
  },
  grown: (height: string) => ({
    height,
  }),
  ends: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: textSizes.figure,
    color: colors.mutedForeground,
  },
});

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
    <div {...stylex.props(styles.chart)}>
      <div
        {...stylex.props(styles.bars)}
        role="img"
        aria-label={t('dailyHeatmap')}
        data-day-bars
      >
        {shown
          .map((day) => {
            const share = peak === 0 ? 0 : (day.tokens / peak) * PERCENT;
            const grown = styles.grown(`${String(share)}%`);
            return (
              <span
                key={day.date}
                {...tip.controlFor(day.date)}
                {...stylex.props(styles.day)}
                data-date={day.date}
                data-idle={day.tokens === 0 ? '' : undefined}
              >
                <motion.span
                  {...stylex.props(styles.bar, day.tokens === 0 && styles.idle, grown)}
                  initial={initial}
                  animate={animate}
                  transition={fillTransition}
                />
              </span>
            );
          })}
        {tip.surface}
      </div>
      <div {...stylex.props(styles.ends)}>
        {ends
          .map((day) => {
            return <span key={day}>{formatDay(day, i18n.language)}</span>;
          })}
      </div>
    </div>
  );
};
