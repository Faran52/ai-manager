import { ISO_DATE_LENGTH } from './formatUtils';

export const MS_PER_DAY = 86_400_000;
const MS_PER_MINUTE = 60_000;

// The day on this computer's own calendar, as YYYY-MM-DD, or '' for no real time.
export const localDayOf = (instant: number | string): string => {
  const at = new Date(instant);
  const localMs = at.getTime() - (at.getTimezoneOffset() * MS_PER_MINUTE);

  return Number.isNaN(localMs)
    ? ''
    : new Date(localMs)
        .toISOString()
        .slice(0, ISO_DATE_LENGTH);
};

// Counted on the calendar, so a clock change cannot skip or repeat a day.
export const daysBefore = (day: string, count: number): string => {
  return new Date(Date.parse(day) - (count * MS_PER_DAY))
    .toISOString()
    .slice(0, ISO_DATE_LENGTH);
};

export const formatDay = (day: string, language: string): string => {
  return new Date(day).toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
};
