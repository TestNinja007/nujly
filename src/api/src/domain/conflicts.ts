import { clock } from '../clock.js';
import { query } from '../db/pool.js';
import {
  collidingInstants,
  everyOccurrenceIn,
  type Occurrence,
  type ScheduleSpec,
} from '../recurrence/engine.js';
import type { AlarmRow } from './mappers.js';

/**
 * R-08: two enabled alarms in one folder may not share a UTC instant within the
 * next 90 days.
 *
 * The window is evaluated per request against the server clock, so moving the
 * test clock moves the window, and a pair that collides in month five only
 * becomes a conflict once time has caught up with it.
 */
export const CONFLICT_WINDOW_DAYS = 90;

export interface Collision {
  alarmId: string;
  alarmName: string;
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

/**
 * Every enabled alarm in the same scope, optionally excluding one by id.
 *
 * Unfiled alarms collide with each other and with nothing else: the bucket
 * behaves as one more folder, so the rule stays the same sentence wherever an
 * alarm happens to live.
 */
async function enabledSiblings(
  userId: string,
  folderId: string | null,
  excludeAlarmId?: string,
): Promise<AlarmRow[]> {
  const params: (string | null)[] = [folderId ?? userId];
  const scope = folderId ? 'folder_id = $1' : 'user_id = $1 AND folder_id IS NULL';
  let sql = `SELECT id, folder_id, name, note, enabled, time_of_day, timezone, start_date,
                    end_date, end_time, end_after_occurrences, speech_text, speech_final_text, speech_voice,
                    end_time_of_day, repeat_every,
                    repeat_unit, rule, self_destruct, starts_now, created_at, updated_at
               FROM alarms
              WHERE ${scope} AND enabled = true`;

  if (excludeAlarmId) {
    params.push(excludeAlarmId);
    sql += ` AND id <> $2`;
  }

  return (await query<AlarmRow>(sql, params)).rows;
}

/** At most this many of the instants two alarms would share are listed; the count has the rest. */
export const MAX_LISTED_COLLISIONS = 50;

/** An alarm that a schedule not yet saved would ring at the same moment as. */
export interface Conflict {
  alarmId: string;
  alarmName: string;
  /** How many instants the two would share, across the whole window. */
  collisionCount: number;
  /** The first of them, earliest first, on the candidate's own clock. */
  collisions: Occurrence[];
}

const ascending = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0);

/**
 * Every enabled alarm in the same scope that a candidate schedule would share
 * an instant with, and where, earliest first.
 *
 * The wizard shows these while the schedule is being set, so a refusal at
 * Create is never the first the person hears of one; and Create refuses the
 * first of them, so the two can never disagree.
 */
export async function conflictsFor(
  userId: string,
  folderId: string | null,
  candidate: ScheduleSpec,
  excludeAlarmId?: string,
): Promise<Conflict[]> {
  const window = conflictWindow();
  const siblings = await enabledSiblings(userId, folderId, excludeAlarmId);
  if (siblings.length === 0) return [];

  // Expanded once, however many alarms it is compared with.
  const rings = everyOccurrenceIn(candidate, window);
  if (rings.length === 0) return [];

  const conflicts: Conflict[] = [];
  for (const sibling of siblings) {
    const theirs = new Set(everyOccurrenceIn(specFromRow(sibling), window).map((ring) => ring.utc));
    const shared = rings.filter((ring) => theirs.has(ring.utc));
    if (shared.length === 0) continue;
    conflicts.push({
      alarmId: sibling.id,
      alarmName: sibling.name,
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
 * The first collision a candidate schedule would have with an existing enabled
 * alarm in the same folder, or undefined when there is none.
 *
 * Only called for alarms that are themselves enabled: a disabled alarm is
 * invisible to this rule in both directions.
 */
export async function findCollision(
  userId: string,
  folderId: string | null,
  candidate: ScheduleSpec,
  excludeAlarmId?: string,
): Promise<Collision | undefined> {
  const [first] = await conflictsFor(userId, folderId, candidate, excludeAlarmId);
  if (!first) return undefined;
  return { alarmId: first.alarmId, alarmName: first.alarmName, utc: first.collisions[0]!.utc };
}

export interface ConflictPair {
  alarmAId: string;
  alarmAName: string;
  alarmBId: string;
  alarmBName: string;
  /** The earliest instant the two share inside the window. */
  firstUtc: string;
  /** How many instants they share in total, across the whole window. */
  collisionCount: number;
}

/**
 * Every colliding pair currently present in a folder. Non-empty only because
 * enabling an alarm does not run the check that creating one does; see the
 * README section on conflicts.
 */
export async function conflictsInFolder(
  userId: string,
  folderId: string | null,
): Promise<ConflictPair[]> {
  const window = conflictWindow();
  const alarms = await enabledSiblings(userId, folderId);
  const pairs: ConflictPair[] = [];

  for (let i = 0; i < alarms.length; i += 1) {
    for (let j = i + 1; j < alarms.length; j += 1) {
      const a = alarms[i]!;
      const b = alarms[j]!;
      const shared = collidingInstants(specFromRow(a), specFromRow(b), window);
      const first = shared[0];
      if (!first) continue;

      // One entry per colliding pair rather than one per instant: two daily
      // alarms on the same minute collide ninety times in the window, and
      // ninety identical rows would tell the reader nothing the first does not.
      pairs.push({
        alarmAId: a.id,
        alarmAName: a.name,
        alarmBId: b.id,
        alarmBName: b.name,
        firstUtc: first,
        collisionCount: shared.length,
      });
    }
  }

  pairs.sort((left, right) => left.firstUtc.localeCompare(right.firstUtc));
  return pairs;
}
