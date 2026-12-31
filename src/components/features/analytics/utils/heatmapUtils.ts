import { daysBefore } from '@lib/utils/dayUtils';

import {
  DAYS_IN_WEEK,
  WASH_SCALE,
  WEEKS_SHOWN,
} from '../constants';

export interface HeatmapDay {
  readonly date: string;
  readonly tokens: number;
  readonly messages: number;
}

export interface HeatmapMonth {
  readonly key: string;
  readonly label: string;
  readonly weeks: readonly HeatmapWeek[];
}

export interface HeatmapWeek {
  readonly key: string;
  // Monday first, so a column is one week read top to bottom.
  readonly days: readonly HeatmapDay[];
  // Set on the first week of a month, which is where its name is written.
  readonly month?: string | undefined;
}

export interface HeatmapActivity {
  readonly date: string;
  readonly tokens: number;
  readonly messages: number;
}

type HeatmapLevel = 0 | 1 | 2 | typeof HEAVIEST_LEVEL;

const LIGHT_SHARE = 0.25;
const MEDIUM_SHARE = 0.6;
const HEAVIEST_LEVEL = 3;

export const levelFor = (tokens: number, peak: number): HeatmapLevel => {
  if (tokens <= 0 || peak === 0) {
    return 0;
  }

  if (tokens < peak * LIGHT_SHARE) {
    return 1;
  }

  return tokens < peak * MEDIUM_SHARE ? 2 : HEAVIEST_LEVEL;
};

export const levelClass = (tokens: number, peak: number): string => {
  return WASH_SCALE[levelFor(tokens, peak)];
};

// Every day of the span, the quiet ones too, so the bars keep their distances.
export const daysTo = (
  activity: readonly HeatmapActivity[],
  today: string,
  count: number,
): readonly HeatmapActivity[] => {
  const byDate = new Map(activity
    .map((day) => {
      const pair = [day.date, day] as const;
      return pair;
    }));

  return Array.from({ length: count }, (_unused, index) => {
    const date = daysBefore(today, count - 1 - index);
    const quiet: HeatmapActivity = {
      date,
      tokens: 0,
      messages: 0,
    };

    return byDate.get(date) ?? quiet;
  });
};

// Columns are weeks and rows are weekdays, so a habit shows up as a row and a
// busy fortnight as neighbouring columns. A flat run of squares shows neither.
export const weeksTo = (
  activity: readonly HeatmapActivity[],
  today: string,
  language: string,
): readonly HeatmapWeek[] => {
  const byDate = new Map(activity
    .map((day) => {
      const pair = [day.date, day] as const;
      return pair;
    }));
  // Monday of the current week, so the last column is the one in progress.
  const intoWeek = (new Date(today).getUTCDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  const lastMonday = daysBefore(today, intoWeek);
  const weeks: HeatmapWeek[] = [];

  for (let week = WEEKS_SHOWN - 1; week >= 0; week -= 1) {
    const start = daysBefore(lastMonday, week * DAYS_IN_WEEK);
    const days = Array.from({ length: DAYS_IN_WEEK }, (_unused, weekday) => {
      const date = daysBefore(start, -weekday);
      const found = byDate.get(date);

      const entry = {
        date,
        tokens: found?.tokens ?? 0,
        messages: found?.messages ?? 0,
      } as const;
      return entry;
    });
    const startDate = new Date(start);
    const previous = new Date(daysBefore(start, DAYS_IN_WEEK));
    // The opening column is always named: the window starts mid-month, and an
    // unnamed block of days at the front says nothing about when it is.
    const opens = week === WEEKS_SHOWN - 1;

    weeks.push({
      key: start,
      days,
      ...!opens && startDate.getUTCMonth() === previous.getUTCMonth()
        ? {}
        : {
            month: startDate.toLocaleDateString(language, {
              month: 'short',
              timeZone: 'UTC',
            }),
          },
    });
  }

  return weeks;
};

// A week is filed under the month its Monday falls in, the same rule that
// decides where the name is written. Ungrouped, the names had nothing to sit on.
export const monthsOf = (weeks: readonly HeatmapWeek[]): readonly HeatmapMonth[] => {
  const months: HeatmapMonth[] = [];

  for (const week of weeks) {
    const current = months.at(-1);

    if (current == null || week.month != null) {
      months.push({
        key: week.key,
        label: week.month ?? '',
        weeks: [week],
      });

      continue;
    }

    months[months.length - 1] = {
      ...current,
      weeks: [...current.weeks, week],
    };
  }

  return months;
};
