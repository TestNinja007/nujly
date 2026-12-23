import type { RecentRing, UpcomingOccurrence } from '../api/types';

/** Rows in Up next: rings still to come first, then what rang, to fill it. */
export const UP_NEXT_ROWS = 5;

export interface UpNextRows {
  /** Each alarm once, at its next ring, soonest first. */
  next: UpcomingOccurrence[];
  /** Each alarm not already listed, at its latest ring, newest first. */
  earlier: RecentRing[];
}

/**
 * Up next's rows: each alarm once, at its next ring, and while fewer than
 * `rows` are still to come, what rang most recently in their place. A ring
 * to come takes a row back from them as soon as there is one.
 *
 * A ring the upcoming list gave that has since come due counts as rung, so a
 * row does not vanish between the two lists' polls.
 */
export function upNextRows(
  upcoming: readonly UpcomingOccurrence[],
  recent: readonly RecentRing[],
  now: Date,
  rows = UP_NEXT_ROWS,
): UpNextRows {
  const next: UpcomingOccurrence[] = [];
  const passed: RecentRing[] = [];
  for (const item of upcoming) {
    if (Date.parse(item.utc) <= now.getTime()) {
      passed.push({
        alarmId: item.alarmId,
        alarmName: item.alarmName,
        folderId: item.folderId,
        folderName: item.folderName,
        timezone: item.timezone,
        utc: item.utc,
        local: item.local,
        played: false,
      });
      continue;
    }
    if (next.length === rows) continue;
    // Each alarm once, at its next ring: one that repeats every few minutes
    // would otherwise be all there is, and its "1 of 18" says it repeats.
    if (next.some((shown) => shown.alarmId === item.alarmId)) continue;
    next.push(item);
  }

  const listed = new Set(next.map((item) => item.alarmId));
  const earlier: RecentRing[] = [];
  const rung = [...passed, ...recent]
    .filter((ring) => Date.parse(ring.utc) <= now.getTime())
    .sort((left, right) => Date.parse(right.utc) - Date.parse(left.utc));
  for (const ring of rung) {
    if (next.length + earlier.length >= rows) break;
    if (listed.has(ring.alarmId)) continue;
    listed.add(ring.alarmId);
    earlier.push(ring);
  }

  return { next, earlier };
}
