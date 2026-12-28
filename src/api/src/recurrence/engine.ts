import { DateTime, Info } from 'luxon';
import type { Rule, Weekday } from '../schemas/rule.js';

/**
 * The recurrence engine.
 *
 * Every calculation happens in the alarm's own zone and is only then converted
 * to a UTC instant. The container's local time is never consulted.
 *
 * Two behaviours are load-bearing. Both are applied in `resolverFor`, and
 * deliberately not inherited from Luxon:
 *
 *   R-06  A local time inside a spring-forward gap moves forward by the length
 *         of the gap. In Toronto 02:30 becomes 03:30; in Lord Howe, whose gap
 *         is thirty minutes, 02:15 becomes 02:45.
 *   R-07  A local time that happens twice resolves to the first of the two:
 *         the earlier instant, under the offset in force before the clocks
 *         went back.
 *
 * Both were once described here as Luxon's defaults, "verified rather than
 * assumed". R-07 was verified in October, and Luxon's answer for a repeated
 * time depends on the date the code runs - see `resolverFor`.
 */

export interface Occurrence {
  /** ISO-8601 UTC, seconds precision, e.g. 2026-10-04T13:30:00Z */
  utc: string;
  /** The same instant in the alarm's zone, with its offset. */
  local: string;
}

/**
 * An occurrence together with where it sits in its own day.
 *
 * Both are needed to say "this is your second of three warnings" without the
 * caller having to fetch the whole day and count. `countInDay` is the total for
 * that day even when the requested window clips it, since a message about
 * being third of five should not change because someone asked a narrow
 * question.
 *
 * The total is of the times it rings that day. A series that ends partway
 * through a day, by its count or at its end date and time, does not count the
 * slots it never reaches.
 */
export interface PlacedOccurrence extends Occurrence {
  indexInDay: number;
  countInDay: number;
}

export interface ScheduleSpec {
  timeOfDay: string;
  timezone: string;
  startDate: string;
  endDate?: string | null;
  /**
   * An optional time of day on `endDate`, so the series can stop at a precise
   * instant rather than running to the end of that day. Not the same as
   * `endTimeOfDay`, which closes the repeat window on every day.
   */
  endTime?: string | null;
  endAfterOccurrences?: number | null;
  rule: Rule;
  /**
   * Repeating within each selected day. The rule decides which days; these
   * decide which times on those days. All three travel together or none does.
   *
   * `endTimeOfDay` closes the window each day and is a different thing from
   * `endDate`, which ends the series.
   */
  endTimeOfDay?: string | null;
  repeatEvery?: number | null;
  repeatUnit?: 'seconds' | 'minutes' | 'hours' | null;
  /**
   * Made with the wizard's Now, whose start is the moment it was saved and
   * passes in silence: an alarm that repeats within the day first rings one
   * interval after its start, and counts its rings from there. One set for a
   * time rings at its start. Without a repeat there is no interval to wait,
   * so either rings at its start.
   */
  startsNow?: boolean | null;
}

export interface OccurrenceWindow {
  /** Inclusive lower bound. Occurrences at exactly `from` are included. */
  from?: Date;
  /** Inclusive upper bound. */
  to?: Date;
  limit: number;
}

const WEEKDAY_NUMBERS: Record<Weekday, number> = {
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
  SU: 7,
};

/**
 * A guard against a rule that produces almost nothing across a long span, for
 * instance monthly_day 31 queried over centuries. Generous enough that no
 * legitimate request reaches it.
 */
const MAX_CANDIDATES = 200_000;

export class RecurrenceError extends Error {}

function parseLocalDate(date: string, zone: string): DateTime {
  return DateTime.fromISO(date, { zone });
}

/** Seconds since midnight, from an HH:mm string. */
function secondsOfDay(timeOfDay: string): number {
  const [rawHour, rawMinute] = timeOfDay.split(':');
  return (Number.parseInt(rawHour ?? '', 10) * 60 + Number.parseInt(rawMinute ?? '', 10)) * 60;
}

/** How many seconds one step of a repeat unit covers. */
export function stepSeconds(every: number, unit: 'seconds' | 'minutes' | 'hours'): number {
  if (unit === 'hours') return every * 3600;
  if (unit === 'minutes') return every * 60;
  return every;
}

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/**
 * A local calendar date as a day number, counted from 1970-01-01 and blind to
 * zones and to the time of day, so two dates can be subtracted.
 *
 * Not Date.UTC: it reads a year below 100 as 1900 plus that year, and the
 * schema accepts any real date from 0001-01-01.
 */
function calendarDay(date: DateTime): number {
  const day = new Date(0);
  day.setUTCFullYear(date.year, date.month - 1, date.day);
  return Math.round(day.getTime() / DAY_MS);
}

/**
 * Turns wall-clock times on one local date into instants: give it the date,
 * then call the result with a second-of-day. This is the single place where
 * R-06 and R-07 take effect.
 *
 * Neither is left to Luxon. Given a wall-clock time, Luxon starts from a guess
 * at the offset and keeps the first instant that agrees with it. Its guess is
 * the zone's offset at the moment the code runs, read from Date.now() - so the
 * test clock in clock.ts does not reach it either. A repeated time agrees with
 * both offsets, so the guess decided it: the first instant while the zone was
 * on summer time, the second all winter. R-07's tests passed when they were
 * written in October and failed from 1 November.
 *
 * Here nothing depends on when the code runs. Every instant that shows a time
 * on this date falls between a day before the date and a day after it, so the
 * offsets the zone uses at those two points are the only candidates: one on
 * most dates, two when the clocks change nearby. (That assumes no zone changes
 * offset twice within three days.) For each time, a candidate is kept only if
 * the zone really is on that offset at the instant it gives:
 *
 *   two kept   the time happens twice   R-07: the earlier
 *   one kept   an ordinary time         that one
 *   none kept  the time is skipped      R-06: forward by the length of the
 *                                       gap, which is reading the time with
 *                                       the offset from before it
 *
 * The offsets are looked up once per date rather than once per time, because
 * a dense schedule resolves thousands of times a day and each lookup is the
 * expensive part.
 */
function resolverFor(date: DateTime, zone: string): (secondOfDay: number) => DateTime {
  const tz = Info.normalizeZone(zone);

  // The date's midnight as a number, as though it were UTC. A wall-clock
  // reading is that plus the second-of-day, and subtracting an offset turns
  // the reading into an instant.
  const midnight = calendarDay(date) * DAY_MS;
  const before = tz.offset(midnight - DAY_MS);
  const after = tz.offset(midnight + 2 * DAY_MS);
  const offsets = before === after ? [before] : [before, after];

  return (secondOfDay) => {
    const wall = midnight + secondOfDay * 1000;

    let earliest: DateTime | undefined;
    for (const offset of offsets) {
      const candidate = DateTime.fromMillis(wall - offset * MINUTE_MS, { zone: tz });
      if (candidate.offset !== offset) continue;
      if (!earliest || candidate < earliest) earliest = candidate;
    }

    return earliest ?? DateTime.fromMillis(wall - before * MINUTE_MS, { zone: tz });
  };
}

/**
 * The wall-clock minutes an alarm fires at on any day it falls on.
 *
 * Without a window that is just the one time. With one it walks from the start
 * to the end inclusive, so 09:00 to 09:10 every 5 minutes gives 09:00, 09:05
 * and 09:10; made with Now, the start passes in silence and it gives 09:05 and
 * 09:10.
 *
 * These are wall-clock times, resolved to instants individually, so a spring
 * forward moves the affected occurrences by R-06 rather than sliding the whole
 * window. A window that spans the gap simply has fewer distinct instants that
 * day, which is what "between 09:00 and 17:00 local" ought to mean.
 */
function secondsWithinDay(spec: ScheduleSpec): number[] {
  const start = secondsOfDay(spec.timeOfDay);

  if (!spec.endTimeOfDay || !spec.repeatEvery || !spec.repeatUnit) return [start];

  const end = secondsOfDay(spec.endTimeOfDay);
  const step = stepSeconds(spec.repeatEvery, spec.repeatUnit);
  if (step <= 0 || end < start) return [start];

  const seconds: number[] = [];
  for (let at = start; at <= end && seconds.length < MAX_PER_DAY; at += step) {
    seconds.push(at);
  }
  return spec.startsNow ? seconds.slice(1) : seconds;
}

/**
 * What play runs: one day of the alarm's rings, as offsets from its start.
 *
 * Play starts an alarm as if now were its start time (CLAUDE.md, "The
 * signed-in app"), so these are measured from the press: the first at
 * `firstOffsetSeconds`, then one every `everySeconds`, `count` in all. A day's
 * rings are always evenly spaced, which is what lets three numbers stand for
 * them; dropping a silent start or stopping at a count keeps them so.
 *
 * Set for a time, an alarm rings at its start, so the first offset is 0.
 * Made with Now and repeating, it is one interval. A count caps the run, and
 * includes the ring at the press: "every 45 minutes, three times" pressed at
 * 13:10 rings at 13:10, 13:55 and 14:40.
 *
 * Elapsed seconds, not wall-clock times: a run is the time between rings, and
 * a clock change in the middle of it moves no ring.
 */
export interface RingPlan {
  firstOffsetSeconds: number;
  /** Null when it rings only once. */
  everySeconds: number | null;
  count: number;
}

export function ringPlan(spec: ScheduleSpec): RingPlan {
  const start = secondsOfDay(spec.timeOfDay);
  const day = secondsWithinDay(spec);
  const count = Math.min(day.length, spec.endAfterOccurrences ?? day.length);
  const [first, second] = day;

  return {
    firstOffsetSeconds: first === undefined ? 0 : first - start,
    everySeconds:
      count > 1 && first !== undefined && second !== undefined ? second - first : null,
    count,
  };
}

/**
 * The density ceiling, also enforced when a schedule is saved.
 *
 * Both ends of a window are included, so every ten seconds across ten hours is
 * 3,601 occurrences rather than 3,600 — the round-looking number is one short
 * of the case people actually ask for. 4,000 clears it, and covers every second
 * for an hour or every minute for a full day.
 *
 * The ceiling exists because of R-08: conflict detection compares two alarms'
 * whole occurrence sets across ninety days, which this bounds at 360,000 each.
 */
export const MAX_PER_DAY = 4000;

/**
 * Candidate local dates for the rule, ascending, from startDate.
 *
 * Given a `notBefore` later than startDate, candidates before that date may be
 * skipped without being produced, and none on or after it is. The cadence is
 * still counted from startDate, so an interval of three days lands on the same
 * dates whether it is entered at the start or a year in.
 */
function* candidateDates(spec: ScheduleSpec, notBefore?: DateTime): Generator<DateTime> {
  const zone = spec.timezone;
  const start = parseLocalDate(spec.startDate, zone);
  if (!start.isValid) throw new RecurrenceError(`Invalid startDate: ${spec.startDate}`);

  const rule = spec.rule;
  const first = notBefore && calendarDay(notBefore) > calendarDay(start) ? notBefore : start;

  switch (rule.type) {
    case 'once': {
      yield start;
      return;
    }

    case 'daily': {
      for (let cursor = first, i = 0; i < MAX_CANDIDATES; i += 1, cursor = cursor.plus({ days: 1 })) {
        yield cursor;
      }
      return;
    }

    case 'weekly': {
      const wanted = new Set(rule.byWeekday.map((day) => WEEKDAY_NUMBERS[day]));
      for (let cursor = first, i = 0; i < MAX_CANDIDATES; i += 1, cursor = cursor.plus({ days: 1 })) {
        if (wanted.has(cursor.weekday)) yield cursor;
      }
      return;
    }

    case 'monthly_day': {
      // R-04: a month shorter than dayOfMonth is skipped outright. February
      // never yields a 31st, and nothing is clamped back to the 28th or 30th.
      let month = first.startOf('month');
      for (let i = 0; i < MAX_CANDIDATES; i += 1, month = month.plus({ months: 1 })) {
        if (rule.dayOfMonth > month.daysInMonth!) continue;
        const candidate = month.set({ day: rule.dayOfMonth });
        if (candidate < start) continue;
        yield candidate;
      }
      return;
    }

    case 'monthly_nth': {
      const weekday = WEEKDAY_NUMBERS[rule.weekday];
      let month = first.startOf('month');
      for (let i = 0; i < MAX_CANDIDATES; i += 1, month = month.plus({ months: 1 })) {
        const candidate = nthWeekdayOfMonth(month, weekday, rule.nth);
        // R-05: a month that has no such weekday is skipped rather than
        // clamped. This is why 5 is not an accepted value for nth.
        if (!candidate) continue;
        if (candidate < start) continue;
        yield candidate;
      }
      return;
    }

    case 'interval': {
      if (rule.unit === 'months') {
        // The anchor day comes from startDate, and short months are skipped
        // exactly as in R-04 rather than clamped.
        const anchorDay = start.day;
        const monthsIn = (first.year - start.year) * 12 + (first.month - start.month);
        const skipped = Math.floor(monthsIn / rule.every);
        for (let i = skipped, n = 0; n < MAX_CANDIDATES; i += 1, n += 1) {
          const month = start.startOf('month').plus({ months: i * rule.every });
          if (anchorDay > month.daysInMonth!) continue;
          yield month.set({ day: anchorDay });
        }
        return;
      }

      /*
       * Each date is counted from startDate rather than stepped from the one
       * before, which is what lets the walk begin anywhere. It also keeps the
       * cadence where a date never existed: Samoa skipped 30 December 2011,
       * and stepping from a date moved past the gap used to shift every later
       * one by a day.
       */
      const stepDays = rule.unit === 'weeks' ? rule.every * 7 : rule.every;
      const skipped = Math.floor((calendarDay(first) - calendarDay(start)) / stepDays);
      for (let i = skipped, n = 0; n < MAX_CANDIDATES; i += 1, n += 1) {
        yield start.plus({ days: i * stepDays });
      }
      return;
    }
  }
}

/**
 * The nth occurrence of a weekday within a month, or undefined when the month
 * does not contain one. `nth` of -1 means the last.
 */
function nthWeekdayOfMonth(month: DateTime, weekday: number, nth: number): DateTime | undefined {
  if (nth === -1) {
    const lastDay = month.endOf('month').startOf('day');
    const delta = (lastDay.weekday - weekday + 7) % 7;
    return lastDay.minus({ days: delta });
  }

  const firstDay = month.startOf('month');
  const delta = (weekday - firstDay.weekday + 7) % 7;
  const candidate = firstDay.plus({ days: delta + (nth - 1) * 7 });
  return candidate.month === month.month ? candidate : undefined;
}

function formatOccurrence(instant: DateTime): Occurrence {
  return {
    utc: instant.toUTC().toISO({ suppressMilliseconds: true })!,
    local: instant.toISO({ suppressMilliseconds: true })!,
  };
}

/**
 * Occurrences for a schedule within a window.
 *
 * `endAfterOccurrences` counts from the very first occurrence the rule ever
 * produces, not from the start of the requested window, so iteration always
 * begins at startDate when a count limit is set. That walk ends once the count
 * is spent, so it is bounded by the count.
 *
 * Without a count it begins just before the window instead. Walking from
 * startDate made every query cost more the older the alarm was - about 0.2 s
 * for a five-minute alarm started ten months earlier, on every poll - and a
 * start date centuries back exhausted MAX_CANDIDATES before reaching the
 * window, so the alarm never fired at all.
 */
export function occurrencesFor(spec: ScheduleSpec, window: OccurrenceWindow): Occurrence[] {
  return placedOccurrencesFor(spec, window).map(({ utc, local }) => ({ utc, local }));
}

/** As `occurrencesFor`, but each occurrence knows its place in its own day. */
export function placedOccurrencesFor(
  spec: ScheduleSpec,
  window: OccurrenceWindow,
): PlacedOccurrence[] {
  const zone = spec.timezone;
  if (!DateTime.local().setZone(zone).isValid) {
    throw new RecurrenceError(`Invalid time zone: ${zone}`);
  }

  const endDate = spec.endDate ? parseLocalDate(spec.endDate, zone).endOf('day') : undefined;

  // With a time, the series stops at that instant on that day; without one it
  // runs to the end of the day, which is what endOf('day') already gives.
  const endInstantMillis = spec.endDate
    ? (spec.endTime
        ? resolverFor(parseLocalDate(spec.endDate, zone), zone)(secondsOfDay(spec.endTime))
        : parseLocalDate(spec.endDate, zone).endOf('day')
      ).toMillis()
    : Number.POSITIVE_INFINITY;
  const maxCount = spec.endAfterOccurrences ?? undefined;

  const fromMillis = window.from?.getTime() ?? Number.NEGATIVE_INFINITY;
  const toMillis = window.to?.getTime() ?? Number.POSITIVE_INFINITY;

  const results: PlacedOccurrence[] = [];
  let produced = 0;

  const secondsOfDayList = secondsWithinDay(spec);

  /*
   * A day before the window's own local date. R-06 can move a time late on
   * one date past midnight into the next - Greenland springs forward at 23:00 -
   * so an occurrence at or after `from` can belong to the date before it.
   *
   * A calendar that goes back a day needs no more: Alaska did in 1867, and a
   * time on the earlier date then happens twice, which R-07 resolves to the
   * first, before the change.
   */
  const notBefore =
    maxCount === undefined && window.from
      ? DateTime.fromJSDate(window.from, { zone }).startOf('day').minus({ days: 1 })
      : undefined;

  for (const date of candidateDates(spec, notBefore)) {
    // R-04's end condition: an endDate stops the rule, inclusive of that day.
    if (endDate && date > endDate) break;
    if (maxCount !== undefined && produced >= maxCount) break;

    /*
     * The day's instants are collected, de-duplicated and sorted before any
     * of them is emitted.
     *
     * A spring-forward gap folds several wall-clock times onto one instant:
     * with a window of 01:30 to 03:30 on 8 March in Toronto, 02:00 and 03:00
     * both resolve to 07:00Z, and 02:30 and 03:30 both to 07:30Z. The
     * duplicates are not adjacent, so comparing against the previous value
     * would miss them — and resolving in wall-clock order does not produce
     * instants in ascending order either.
     */
    const seen = new Set<number>();
    const dayInstants: DateTime[] = [];
    const resolve = resolverFor(date, zone);

    for (const secondOfDay of secondsOfDayList) {
      const instant = resolve(secondOfDay);
      if (!instant.isValid) continue;

      const millis = instant.toMillis();
      if (seen.has(millis)) continue;
      seen.add(millis);
      dayInstants.push(instant);
    }

    dayInstants.sort((left, right) => left.toMillis() - right.toMillis());

    /*
     * How many of the day's slots ring. The series can stop partway through
     * the day, at its end instant or once its count is spent, and the slots
     * after that never ring: every 45 minutes from 13:20 until 23:59, ending
     * after 3, rings three times that day, not fifteen. Both cut off the last
     * of the slots, which are in time order, so the rings are the first ones.
     * The requested window plays no part (see PlacedOccurrence). A day before
     * the series ends costs one comparison, against its last slot.
     */
    let countInDay = dayInstants.length;
    while (countInDay > 0 && dayInstants[countInDay - 1]!.toMillis() > endInstantMillis) {
      countInDay -= 1;
    }
    if (maxCount !== undefined) countInDay = Math.min(countInDay, maxCount - produced);

    let pastWindow = false;

    for (const [indexInDay, instant] of dayInstants.entries()) {
      if (maxCount !== undefined && produced >= maxCount) break;

      const millis = instant.toMillis();

      // The series end is an instant, so an occurrence later on the final day
      // is excluded rather than the whole day being kept or dropped.
      if (millis > endInstantMillis) {
        pastWindow = true;
        break;
      }

      produced += 1;

      if (millis > toMillis) {
        pastWindow = true;
        break;
      }
      if (millis < fromMillis) continue;

      results.push({
        ...formatOccurrence(instant),
        indexInDay: indexInDay + 1,
        countInDay,
      });
      if (results.length >= window.limit) break;
    }

    if (pastWindow || results.length >= window.limit) break;
  }

  return results;
}

/** The first occurrence at or after `from`, or undefined when the rule is spent. */
export function nextOccurrence(spec: ScheduleSpec, from: Date): Occurrence | undefined {
  return occurrencesFor(spec, { from, limit: 1 })[0];
}

/**
 * R-08: the UTC instants two schedules share inside a window. Used to
 * populate the conflicts panel.
 */
export function collidingInstants(
  a: ScheduleSpec,
  b: ScheduleSpec,
  window: { from: Date; to: Date },
): string[] {
  const first = new Set(everyOccurrenceIn(a, window).map((occurrence) => occurrence.utc));
  if (first.size === 0) return [];

  return everyOccurrenceIn(b, window)
    .map((occurrence) => occurrence.utc)
    .filter((utc) => first.has(utc));
}

/** Every occurrence inside a window, as far as R-08 ever compares two schedules. */
export function everyOccurrenceIn(
  spec: ScheduleSpec,
  window: { from: Date; to: Date },
): Occurrence[] {
  return occurrencesFor(spec, { ...window, limit: MAX_OCCURRENCES_PER_COMPARISON });
}

/**
 * High enough to cover the densest schedule across the whole conflict window:
 * MAX_PER_DAY for ninety days is 324,000 occurrences.
 *
 * It used to be 1,000, which was ample when an alarm fired once a day but
 * silently truncated a minute-by-minute one after seventeen hours — so R-08
 * would have declared two colliding alarms compatible simply because it never
 * looked far enough ahead.
 */
const MAX_OCCURRENCES_PER_COMPARISON = 400_000;
