import type { Alarm } from '../api/types';

/** The server's ceiling on an alarm's rings in a day (`MAX_PER_DAY` in its recurrence engine). */
const MAX_PER_DAY = 4000;

const UNIT_SECONDS = { seconds: 1, minutes: 60, hours: 3600 } as const;

function secondsOfDay(timeOfDay: string): number {
  const [hour = Number.NaN, minute = Number.NaN] = timeOfDay
    .split(':')
    .map((part) => Number.parseInt(part, 10));
  return (hour * 60 + minute) * 60;
}

type DayPattern = Pick<
  Alarm,
  'timeOfDay' | 'endTimeOfDay' | 'repeatEvery' | 'repeatUnit' | 'startsNow' | 'endAfterOccurrences'
>;

/**
 * How many times an alarm rings in a day, as the server's ring plan counts
 * them (`ringPlan` in the API's recurrence engine): at its start, then one
 * every interval to the end of its window, both ends included; less the
 * silent start of one made with Now; and no more than its number of times.
 */
export function ringsInDay(alarm: DayPattern): number {
  let count = 1;
  if (alarm.endTimeOfDay && alarm.repeatEvery && alarm.repeatUnit) {
    const start = secondsOfDay(alarm.timeOfDay);
    const end = secondsOfDay(alarm.endTimeOfDay);
    const step = alarm.repeatEvery * UNIT_SECONDS[alarm.repeatUnit];
    if (step > 0 && end >= start) {
      count = Math.min(Math.floor((end - start) / step) + 1, MAX_PER_DAY);
      if (alarm.startsNow) count -= 1;
    }
  }
  return Math.max(0, Math.min(count, alarm.endAfterOccurrences ?? count));
}
