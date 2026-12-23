import type { ScheduleConflict } from '../api/types';
import { clock, ringParts } from './when';

/** The most times of day named for one alarm, before "and more". */
export const TIMES_NAMED = 4;

/** Where an alarm not yet saved would ring at the same moment as another, in words. */
export interface Overlap {
  alarmId: string;
  name: string;
  /** The other alarm's group, which may be any of them, or null when it is in none. */
  folderName: string | null;
  /** The times of day they meet at, on the alarm's own clock, earliest in the day first. */
  times: string[];
  /** Whether they meet at other times of day too. */
  more: boolean;
  /** "today", "tomorrow" or "on Mon, Jan 4": the only day they meet, or the first. */
  day: string;
  /** Whether that day is the only one. */
  oneDay: boolean;
  /** How many times they would meet in the window. */
  count: number;
}

/** The wall-clock parts of a ring, read from the `local` the server sends. */
const timeOf = (local: string) => local.slice(11, 16);
const dateOf = (local: string) => local.slice(0, 10);

/**
 * One alarm's overlap with the schedule being set, as the wizard words it.
 *
 * The times are read from the instants the server lists, the first fifty,
 * which hold every time of day for any alarm that repeats its day; the count
 * is of every instant in the window.
 */
export function describeOverlap(
  conflict: ScheduleConflict,
  options: { timeZone: string; now?: Date },
): Overlap {
  const listed = conflict.collisions;
  const times = [...new Set(listed.map((ring) => timeOf(ring.local)))].sort();
  const first = listed[0];
  const day = first
    ? (ringParts(first.local, { timeZone: options.timeZone, relative: true, now: options.now })
        ?.day ?? dateOf(first.local))
    : '';
  return {
    alarmId: conflict.alarmId,
    name: conflict.alarmName,
    folderName: conflict.folderName,
    times: times.slice(0, TIMES_NAMED).map(clock),
    more: times.length > TIMES_NAMED,
    day: /^(today|tomorrow|yesterday)$/.test(day) ? day : `on ${day}`,
    oneDay:
      new Set(listed.map((ring) => dateOf(ring.local))).size === 1 &&
      conflict.collisionCount === listed.length,
    count: conflict.collisionCount,
  };
}

/** What follows the times: " today", or ", from today: 182 times in the next 90 days". */
export function whenPhrase(overlap: Overlap, windowDays: number): string {
  if (overlap.oneDay) return ` ${overlap.day}`;
  const from = overlap.day.replace(/^on /, '');
  return `, from ${from}: ${timesPhrase(overlap.count)} in the next ${windowDays} days`;
}

/** "once", "twice", "182 times" or "4,320 times". */
export function timesPhrase(count: number): string {
  if (count === 1) return 'once';
  if (count === 2) return 'twice';
  return `${String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} times`;
}

/** Each ring it would share, by its instant, with the names of the alarms it meets there. */
export function overlapsByRing(conflicts: readonly ScheduleConflict[]): Map<string, string[]> {
  const byRing = new Map<string, string[]>();
  for (const conflict of conflicts) {
    for (const ring of conflict.collisions) {
      byRing.set(ring.utc, [...(byRing.get(ring.utc) ?? []), conflict.alarmName]);
    }
  }
  return byRing;
}

/** "123", "123 and Wake up", "123, Wake up and Stretch". */
export function namesPhrase(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
