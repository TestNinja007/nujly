import { clock } from '../clock.js';
import { query } from '../db/pool.js';
import { everyOccurrenceIn, type Occurrence, type ScheduleSpec } from '../recurrence/engine.js';
import type { AlarmRow } from './mappers.js';

/**
 * R-08: no two of a person's enabled alarms may share a UTC instant within the
 * next 90 days, whatever groups they are in. Until 23 December 2026 the rule
 * held within one group at a time, the alarms in no group counting as one more.
 *
 * The window is evaluated per request against the server clock, so moving the
 * test clock moves the window, and a pair that collides in month five only
 * becomes a conflict once time has caught up with it.
 */
export const CONFLICT_WINDOW_DAYS = 90;

export interface Collision {
  alarmId: string;
  alarmName: string;
  /** The other alarm's group, or null when it is in none. */
  folderId: string | null;
  folderName: string | null;
  utc: string;
}

export function conflictWindow(): { from: Date; to: Date } {
  const from = clock.now();
  const to = new Date(from.getTime() + CONFLICT_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return { from, to };
}

export function specFromRow(row: AlarmRow): ScheduleSpec {
  return {
    timeOfDay: row.time_of_day,
    timezone: row.timezone,
    startDate: row.start_date,
    endDate: row.end_date,
    endTime: row.end_time,
    endAfterOccurrences: row.end_after_occurrences,
    endTimeOfDay: row.end_time_of_day,
    repeatEvery: row.repeat_every,
    repeatUnit: row.repeat_unit,
    rule: row.rule,
    startsNow: row.starts_now,
  };
}

/** An enabled alarm, and the name of its group: null for the alarms in no group. */
type PlacedAlarm = AlarmRow & { folder_name: string | null };

/**
 * Every enabled alarm the person has, in any group or in none, optionally
 * excluding one by id.
 */
async function enabledAlarms(userId: string, excludeAlarmId?: string): Promise<PlacedAlarm[]> {
  const params: string[] = [userId];
  let sql = `SELECT a.id, a.folder_id, f.name AS folder_name, a.name, a.note, a.enabled,
                    a.time_of_day, a.timezone, a.start_date, a.end_date, a.end_time,
                    a.end_after_occurrences, a.speech_text, a.speech_final_text, a.speech_voice,
                    a.end_time_of_day, a.repeat_every, a.repeat_unit, a.rule, a.self_destruct,
                    a.starts_now, a.created_at, a.updated_at
               FROM alarms a
               LEFT JOIN folders f ON f.id = a.folder_id
              WHERE a.user_id = $1 AND a.enabled = true`;

  if (excludeAlarmId) {
    params.push(excludeAlarmId);
    sql += ` AND a.id <> $2`;
  }

  return (await query<PlacedAlarm>(sql, params)).rows;
}

/** At most this many of the instants two alarms would share are listed; the count has the rest. */
export const MAX_LISTED_COLLISIONS = 50;

/** An alarm that a schedule not yet saved would ring at the same moment as. */
export interface Conflict {
  alarmId: string;
  alarmName: string;
  /** Its group, which may be any of the person's, or null when it is in none. */
  folderId: string | null;
  folderName: string | null;
  /** How many instants the two would share, across the whole window. */
  collisionCount: number;
  /** The first of them, earliest first, on the candidate's own clock. */
  collisions: Occurrence[];
}

const ascending = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);

/**
 * Every enabled alarm of the person's that a candidate schedule would share an
 * instant with, in whichever group, and where, earliest first.
 *
 * The wizard shows these while the schedule is being set, so a refusal at
 * Create is never the first the person hears of one; and Create refuses the
 * first of them, so the two can never disagree.
 */
export async function conflictsFor(
  userId: string,
  candidate: ScheduleSpec,
  excludeAlarmId?: string,
): Promise<Conflict[]> {
  const window = conflictWindow();
  const others = await enabledAlarms(userId, excludeAlarmId);
  if (others.length === 0) return [];

  // Expanded once, however many alarms it is compared with.
  const rings = everyOccurrenceIn(candidate, window);
  if (rings.length === 0) return [];

  const conflicts: Conflict[] = [];
  for (const other of others) {
    const theirs = new Set(everyOccurrenceIn(specFromRow(other), window).map((ring) => ring.utc));
    const shared = rings.filter((ring) => theirs.has(ring.utc));
    if (shared.length === 0) continue;
    conflicts.push({
      alarmId: other.id,
      alarmName: other.name,
      folderId: other.folder_id,
      folderName: other.folder_name,
      collisionCount: shared.length,
      collisions: shared.slice(0, MAX_LISTED_COLLISIONS),
    });
  }

  // Ties break on the lower alarm id, so the order is stable across requests.
  return conflicts.sort(
    (left, right) =>
      ascending(left.collisions[0]!.utc, right.collisions[0]!.utc) ||
      ascending(left.alarmId, right.alarmId),
  );
}

/**
 * The first collision a candidate schedule would have with another of the
 * person's enabled alarms, in any group, or undefined when there is none.
 *
 * Only called for alarms that are themselves enabled: a disabled alarm is
 * invisible to this rule in both directions.
 */
export async function findCollision(
  userId: string,
  candidate: ScheduleSpec,
  excludeAlarmId?: string,
): Promise<Collision | undefined> {
  const [first] = await conflictsFor(userId, candidate, excludeAlarmId);
  if (!first) return undefined;
  return {
    alarmId: first.alarmId,
    alarmName: first.alarmName,
    folderId: first.folderId,
    folderName: first.folderName,
    utc: first.collisions[0]!.utc,
  };
}

/**
 * Two enabled alarms that share an instant, at least one of them in the group
 * asked about. A always is; B is in it too, in another group, or in none.
 */
export interface ConflictPair {
  alarmAId: string;
  alarmAName: string;
  alarmBId: string;
  alarmBName: string;
  /** B's group, or null when it is in none. */
  alarmBFolderId: string | null;
  alarmBFolderName: string | null;
  /** The earliest instant the two share inside the window. */
  firstUtc: string;
  /** How many instants they share in total, across the whole window. */
  collisionCount: number;
}

/**
 * Every colliding pair with an alarm in a group: two of its own, or one of its
 * own and one of the person's others, wherever that one is. Non-empty only
 * because enabling an alarm does not run the check that creating one does; see
 * the README section on conflicts.
 */
export async function conflictsInFolder(
  userId: string,
  folderId: string | null,
): Promise<ConflictPair[]> {
  const window = conflictWindow();
  const alarms = await enabledAlarms(userId);
  const own = alarms.filter((alarm) => alarm.folder_id === folderId);
  if (own.length === 0) return [];

  const utcsOf = (alarm: PlacedAlarm) =>
    everyOccurrenceIn(specFromRow(alarm), window).map((ring) => ring.utc);
  // Each alarm is expanded once, however many it is compared with: the group's
  // own are kept, and each of the others is compared with them as it comes.
  const ownRings = own.map((alarm) => new Set(utcsOf(alarm)));
  const pairs: ConflictPair[] = [];

  /** The group's alarm at `index` against `b`, whose instants come earliest first. */
  const compare = (index: number, b: PlacedAlarm, theirs: Iterable<string>) => {
    const mine = ownRings[index]!;
    let first: string | undefined;
    let count = 0;
    for (const utc of theirs) {
      if (!mine.has(utc)) continue;
      first ??= utc;
      count += 1;
    }
    if (first === undefined) return;

    // One entry per colliding pair rather than one per instant: two daily
    // alarms on the same minute collide ninety times in the window, and
    // ninety identical rows would tell the reader nothing the first does not.
    const a = own[index]!;
    pairs.push({
      alarmAId: a.id,
      alarmAName: a.name,
      alarmBId: b.id,
      alarmBName: b.name,
      alarmBFolderId: b.folder_id,
      alarmBFolderName: b.folder_name,
      firstUtc: first,
      collisionCount: count,
    });
  };

  for (let j = 1; j < own.length; j += 1) {
    for (let i = 0; i < j; i += 1) compare(i, own[j]!, ownRings[j]!);
  }
  for (const other of alarms) {
    if (other.folder_id === folderId) continue;
    const theirs = utcsOf(other);
    for (let i = 0; i < own.length; i += 1) compare(i, other, theirs);
  }

  // Ties break on the alarms' ids, so the order is stable across requests.
  pairs.sort(
    (left, right) =>
      ascending(left.firstUtc, right.firstUtc) ||
      ascending(left.alarmAId, right.alarmAId) ||
      ascending(left.alarmBId, right.alarmBId),
  );
  return pairs;
}
