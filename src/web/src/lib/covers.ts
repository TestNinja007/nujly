import type { Alarm, AlarmRun, UpcomingOccurrence } from '../api/types';
import { alarmRunProgress, type AlarmRunProgress } from './alarmRun';

/**
 * What a group's cover shows on top of its stack, as sample E draws it: an
 * alarm of the group's playing now, or else its next to ring.
 */
export type CoverTop =
  | { kind: 'playing'; alarm: Alarm; progress: AlarmRunProgress }
  | { kind: 'next'; alarm: Alarm; ring: UpcomingOccurrence }
  | { kind: 'idle'; alarm: Alarm }
  | { kind: 'empty' };

/**
 * The alarm on top of a group's cover.
 *
 * One that is playing comes first, the one whose next ring is soonest if
 * several are. Then the next to ring in the coming day, which is as far as
 * the dashboard reads ahead (`upNextList`). With neither, the first of the
 * group's alarms that is on, or else the first of all, and nothing for a
 * group with none. The alarms are taken in the order given, which on the
 * dashboard is by name, and the rings in ring order, as the server sends them.
 *
 * An alarm counts by where it is now: a run or a ring of one that has since
 * moved to another group shows on that group's cover.
 */
export function coverTop(
  groupId: string,
  alarms: readonly Alarm[],
  upcoming: readonly UpcomingOccurrence[],
  runs: readonly AlarmRun[],
  now: Date,
): CoverTop {
  const own = alarms.filter((alarm) => alarm.folderId === groupId);
  const byId = new Map(own.map((alarm) => [alarm.id, alarm]));

  let playing: { alarm: Alarm; progress: AlarmRunProgress } | undefined;
  for (const run of runs) {
    const alarm = byId.get(run.alarmId);
    const progress = alarm ? alarmRunProgress(run, now) : undefined;
    if (!alarm || !progress) continue;
    if (!playing || progress.nextAt < playing.progress.nextAt) playing = { alarm, progress };
  }
  if (playing) return { kind: 'playing', ...playing };

  for (const ring of upcoming) {
    const alarm = byId.get(ring.alarmId);
    if (alarm && Date.parse(ring.utc) > now.getTime()) return { kind: 'next', alarm, ring };
  }

  const first = own.find((alarm) => alarm.enabled) ?? own[0];
  return first ? { kind: 'idle', alarm: first } : { kind: 'empty' };
}

/** The first ring still to come, whatever its group: the one a cover calls "next". */
export function soonestRing(
  upcoming: readonly UpcomingOccurrence[],
  now: Date,
): UpcomingOccurrence | undefined {
  return upcoming.find((ring) => Date.parse(ring.utc) > now.getTime());
}
