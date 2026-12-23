import type { Weekday } from '../api/types';
import { wallClockAt, type WallClock } from './now';

/**
 * Times and dates written for people: "tomorrow at 07:00 AM", not
 * 2026-12-14T07:00:00-05:00, and "Mon, Wed, Fri", not MO, WE, FR.
 *
 * The words are English, as the rest of the app is. The clock is the
 * browser's own, 12- or 24-hour, so a time reads the way the time field next
 * to it does. The hour keeps its leading zero for the same reason: Chrome's
 * time field shows 07:00 AM.
 *
 * A ring is a time of day in its alarm's own zone, and the server sends it as
 * one (`local`, with that zone's offset), so it is shown as it stands. When
 * that zone's clock differs from this device's, the time says whose it is.
 */

export interface ClockStyle {
  /** An English locale: the app's words are English whatever the browser's are. */
  locale: string;
  /** The browser's own clock, read from its own language. */
  hourCycle: 'h11' | 'h12' | 'h23' | 'h24' | undefined;
  /** This device's zone, which "today" and "whose clock" are measured against. */
  timeZone: string;
}

/**
 * The language as Intl writes it, or nothing if Intl cannot read it. Chromium
 * 131 on Linux names "en-US@posix" when the system's locale is C, and Intl
 * refuses that. Read as this module loads, it stopped the whole app from
 * starting, and every page stayed blank.
 */
function readable(tag: string): string | undefined {
  try {
    return Intl.getCanonicalLocales(tag)[0];
  } catch {
    return undefined;
  }
}

function browserStyle(): ClockStyle {
  const preferred =
    typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  return {
    locale:
      preferred.map(readable).find((tag) => tag !== undefined && /^en(-|$)/i.test(tag)) ??
      'en-US',
    hourCycle: new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle,
    timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

function writerFor(style: ClockStyle) {
  // Every wall clock below is held as if it were UTC, so it formats as written.
  const utc = { timeZone: 'UTC' } as const;
  return {
    style,
    clock: new Intl.DateTimeFormat(style.locale, {
      ...utc,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: style.hourCycle,
    }),
    day: new Intl.DateTimeFormat(style.locale, {
      ...utc,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    dayInYear: new Intl.DateTimeFormat(style.locale, {
      ...utc,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}

let writer = writerFor(browserStyle());

/** For tests: write as a given browser would, not as the machine running them. */
export function setClockStyle(style: ClockStyle): void {
  writer = writerFor(style);
}

const MINUTE = 60_000;
const DAY = 86_400_000;

const asUtc = (wall: WallClock) =>
  Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
const dayNumber = (wall: WallClock) =>
  Math.floor(Date.UTC(wall.year, wall.month - 1, wall.day) / DAY);

/** Minutes ahead of UTC that a zone's clock is at that instant. */
function offsetAt(instant: Date, timeZone: string): number {
  const minute = Math.floor(instant.getTime() / MINUTE) * MINUTE;
  return Math.round((asUtc(wallClockAt(instant, timeZone)) - minute) / MINUTE);
}

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

interface Ring {
  wall: WallClock;
  /** Minutes ahead of UTC, in the alarm's zone at that moment. */
  offset: number;
  instant: Date;
}

function parseRing(local: string): Ring | undefined {
  const match = LOCAL.exec(local);
  if (!match) return undefined;
  const [, year = '', month = '', day = '', hour = '', minute = '', zone = 'Z'] = match;
  const offset =
    zone === 'Z'
      ? 0
      : (zone.startsWith('-') ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4)));
  const wall = {
    year: Number(year),
    month: Number(month),
    day: Number(day),
    hour: Number(hour),
    minute: Number(minute),
  };
  return { wall, offset, instant: new Date(asUtc(wall) - offset * MINUTE) };
}

function absoluteDay(wall: WallClock, today: WallClock): string {
  return (wall.year === today.year ? writer.day : writer.dayInYear).format(asUtc(wall));
}

function relativeDay(wall: WallClock, today: WallClock): string {
  switch (dayNumber(wall) - dayNumber(today)) {
    case 0:
      return 'today';
    case 1:
      return 'tomorrow';
    case -1:
      return 'yesterday';
    default:
      return absoluteDay(wall, today);
  }
}

/** "London time" for Europe/London; "UTC+5:30" where only the offset is known. */
function zoneName(timeZone: string | undefined, offset: number): string {
  if (timeZone?.includes('/') && !/^(Etc|GMT|UTC)\b/i.test(timeZone)) {
    const city = timeZone.slice(timeZone.lastIndexOf('/') + 1).replace(/_/g, ' ');
    return `${city} time`;
  }
  if (offset === 0) return 'UTC';
  const hours = Math.floor(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  return `UTC${offset < 0 ? '-' : '+'}${hours}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`;
}

/** A stored time of day, `HH:mm`, on the browser's clock: "07:00 AM" or "07:00". */
export function clock(timeOfDay: string): string {
  const [hour = Number.NaN, minute = Number.NaN] = timeOfDay.split(':').map(Number);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return timeOfDay;
  return writer.clock.format(Date.UTC(2000, 0, 1, hour, minute));
}

export interface RingParts {
  /** "Mon, Dec 14"; or today, tomorrow and yesterday, when asked for. */
  day: string;
  time: string;
  /** Whose clock, when it is not this device's: "London time". */
  zone: string | null;
}

/**
 * A ring, from the `local` the server sends, in parts a list can lay out.
 *
 * `timeZone` is the alarm's zone, when the caller knows it: it names the zone,
 * and it says exactly which day is today there. Without it, today is read
 * from the ring's own offset, which is the zone's offset at the ring and so
 * can be an hour out on a night the clocks change.
 */
export function ringParts(
  local: string,
  options: { timeZone?: string; relative?: boolean; now?: Date } = {},
): RingParts | undefined {
  const ring = parseRing(local);
  if (!ring) return undefined;
  const now = options.now ?? new Date();
  const today = options.timeZone
    ? wallClockAt(now, options.timeZone)
    : wallClockAt(new Date(now.getTime() + ring.offset * MINUTE), 'UTC');
  return {
    day: options.relative ? relativeDay(ring.wall, today) : absoluteDay(ring.wall, today),
    time: writer.clock.format(asUtc(ring.wall)),
    zone:
      offsetAt(ring.instant, writer.style.timeZone) === ring.offset
        ? null
        : zoneName(options.timeZone, ring.offset),
  };
}

/** "tomorrow at 07:00 AM", or "Mon, Dec 21 at 07:00 AM (London time)". */
export function ringPhrase(local: string, timeZone?: string, now?: Date): string {
  const parts = ringParts(local, { timeZone, relative: true, now });
  if (!parts) return local;
  return `${parts.day} at ${parts.time}${parts.zone ? ` (${parts.zone})` : ''}`;
}

/** Only the time of a ring, for a notification shown at that moment. */
export function ringClock(local: string): string {
  return ringParts(local)?.time ?? local;
}

/**
 * An instant on this device's clock. Today's is the time alone unless
 * `sayToday` asks otherwise; any other day says which.
 */
export function instantPhrase(
  iso: string,
  options: { sayToday?: boolean; now?: Date } = {},
): string {
  const parts = instantParts(iso, options.now);
  if (!parts) return iso;
  return parts.day === 'today' && !options.sayToday ? parts.time : `${parts.day} at ${parts.time}`;
}

/** An instant on this device's clock, as a day and a time a list can lay out. */
export function instantParts(
  iso: string,
  now: Date = new Date(),
): { day: string; time: string } | undefined {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return undefined;
  const wall = wallClockAt(instant, writer.style.timeZone);
  return {
    day: relativeDay(wall, wallClockAt(now, writer.style.timeZone)),
    time: writer.clock.format(asUtc(wall)),
  };
}

const WEEKDAYS: Record<Weekday, readonly [short: string, long: string]> = {
  MO: ['Mon', 'Monday'],
  TU: ['Tue', 'Tuesday'],
  WE: ['Wed', 'Wednesday'],
  TH: ['Thu', 'Thursday'],
  FR: ['Fri', 'Friday'],
  SA: ['Sat', 'Saturday'],
  SU: ['Sun', 'Sunday'],
};

const WEEK: Weekday[] = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** "Mon", or "Monday" in full. */
export function weekdayName(day: Weekday, length: 'short' | 'long' = 'short'): string {
  return WEEKDAYS[day][length === 'short' ? 0 : 1];
}

/** "Mon, Wed, Fri" in week order; "Weekdays", "Weekends" and "Every Monday" as people say them. */
export function describeWeekdays(days: readonly Weekday[]): string {
  const chosen = WEEK.filter((day) => days.includes(day));
  const weekend = chosen.includes('SA') || chosen.includes('SU');
  if (chosen.length === 7) return 'Every day';
  if (chosen.length === 5 && !weekend) return 'Weekdays';
  if (chosen.length === 2 && chosen.includes('SA') && chosen.includes('SU')) return 'Weekends';
  const [only] = chosen;
  if (chosen.length === 1 && only) return `Every ${weekdayName(only, 'long')}`;
  if (chosen.length === 0) return 'Weekly';
  return chosen.map((day) => weekdayName(day)).join(', ');
}

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st. */
export function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`;
}

/**
 * Today's date and the time on this device's clock, as a page's dateline:
 * "Thursday, December 17 · 01:24 PM", or "Thursday 17 December · 13:24" in
 * British English.
 */
export function dateline(now: Date = new Date()): string {
  const wall = wallClockAt(now, writer.style.timeZone);
  const date = new Intl.DateTimeFormat(writer.style.locale, {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(asUtc(wall));
  return `${date} · ${writer.clock.format(asUtc(wall))}`;
}

/** A length of time, as people say it: "45 s", "1 min 25 s", "1 h 5 min", "8 h". */
export function duration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  if (whole < 60) return `${whole} s`;
  const minutes = Math.floor(whole / 60);
  if (minutes < 60) return whole % 60 ? `${minutes} min ${whole % 60} s` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}

/**
 * How long until something, to the minute once it is a minute or more away:
 * "in 40 s", "in 16 min", "in 1 h 5 min". Rounded up, so a ring 15 minutes
 * and 10 seconds away is "in 16 min", as a clock that shows minutes would put
 * it, and nothing still to come is "in 0 min".
 */
export function untilPhrase(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  if (seconds < 60) return `in ${seconds} s`;
  return `in ${duration(Math.ceil(seconds / 60) * 60)}`;
}

/**
 * How long ago something was: "just now" within the minute, then "16 min
 * ago", and "2 h ago" once it is an hour or more, when the minutes no longer
 * matter. Rounded down, as a clock that shows minutes would put it.
 */
export function agoPhrase(milliseconds: number): string {
  const minutes = Math.floor(Math.max(0, milliseconds) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

/** A countdown on a clock face: "4:05", "31:05", "1:02:05". */
export function countdown(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
