/**
 * Looking back, for the dashboard: each alarm's latest ring in the last day,
 * which Up next lists once fewer rings are ahead than it has rows, and the run
 * that ended last, which the Running card shows while nothing runs (CLAUDE.md,
 * "The dashboard's two cards").
 *
 * Nothing new is stored. A ring is worked out as every occurrence is, and
 * "rang" means it came due: the server cannot know whether anyone heard it.
 */
import { DateTime } from 'luxon';
import { query } from '../db/pool.js';
import {
  MAX_PER_DAY,
  placedOccurrencesFor,
  ringPlan,
  type RingPlan,
} from '../recurrence/engine.js';
import { hasRung, lastRingAt, ringAt, rungBy } from '../runs/engine.js';
import { runEndsAt, type SequenceSpec } from '../sequences/engine.js';
import type { LastRun, RecentRing } from '../schemas/alarms.js';
import { specFromRow } from './conflicts.js';
import type { AlarmRow } from './mappers.js';

/** As far back as Up next looks ahead. */
export const LOOK_BACK_MS = 24 * 60 * 60 * 1000;

/**
 * Rings one answer lists, each alarm's latest: twice Up next's five rows, so
 * five are left once the alarms it lists for a ring still to come are taken
 * out.
 */
export const MAX_RECENT_RINGS = 10;

/** Ended runs of each kind weighed for the last one; see `howItEnded`. */
const LAST_RUN_CANDIDATES = 10;

/** A run of an alarm, as kept: the press, how it ended, and its rings. */
export interface PastRun {
  startedAt: Date;
  /** Null while it is open. */
  endedAt: Date | null;
  plan: RingPlan;
}

/**
 * Until when a run held the alarm's own rings (`heldByRun`): its last ring,
 * or the stop, if it was stopped before then.
 */
export function heldUntil(run: PastRun): Date {
  const last = lastRingAt(run.plan, run.startedAt);
  return run.endedAt && run.endedAt < last ? run.endedAt : last;
}

/**
 * The latest of an alarm's own rings that sounded, which is not one a run
 * held. The occurrences are in order, oldest first, as the engine gives them.
 */
export function latestOwnRing<T extends { utc: string }>(
  occurrences: readonly T[],
  runs: readonly PastRun[],
): T | undefined {
  for (let index = occurrences.length - 1; index >= 0; index -= 1) {
    const occurrence = occurrences[index];
    if (!occurrence) continue;
    const at = Date.parse(occurrence.utc);
    const held = runs.some(
      (run) => at >= run.startedAt.getTime() && at <= heldUntil(run).getTime(),
    );
    if (!held) return occurrence;
  }
  return undefined;
}

/** The latest ring a run sounded from `from` on, and none after a stop. */
export function latestRunRing(run: PastRun, from: Date, now: Date): Date | undefined {
  const until = run.endedAt && run.endedAt < now ? run.endedAt : now;
  const rung = rungBy(run.plan, run.startedAt, until);
  if (rung === 0) return undefined;
  const at = ringAt(run.plan, run.startedAt, rung);
  return at >= from ? at : undefined;
}

/** Newest first, each alarm once, at its latest ring. */
export function newestEachAlarm<T extends { alarmId: string; utc: string }>(
  rings: readonly T[],
  limit: number,
): T[] {
  const newest = new Map<string, T>();
  for (const ring of rings) {
    const kept = newest.get(ring.alarmId);
    if (!kept || Date.parse(ring.utc) > Date.parse(kept.utc)) newest.set(ring.alarmId, ring);
  }
  return [...newest.values()]
    .sort((left, right) => Date.parse(right.utc) - Date.parse(left.utc))
    .slice(0, limit);
}

/**
 * When a run was over, and how. A run is closed when it is next read, which
 * can be long after its last ring or step if no page was open, so one that
 * completed ended then, not when the server noticed. A stop is kept as it
 * was, unless it came after the run was over anyway.
 */
export function howItEnded(
  storedEnd: Date | null,
  storedReason: 'completed' | 'stopped' | null,
  naturalEnd: Date,
): { endedAt: Date; endedReason: 'completed' | 'stopped' } {
  if (storedEnd && storedEnd < naturalEnd) {
    return { endedAt: storedEnd, endedReason: storedReason ?? 'stopped' };
  }
  return { endedAt: naturalEnd, endedReason: 'completed' };
}

/** The run that ended last; of two that ended together, the one started later. */
export function latestEnded<T extends { endedAt: string; startedAt: string }>(
  runs: readonly T[],
): T | undefined {
  let latest: T | undefined;
  for (const run of runs) {
    if (!latest) {
      latest = run;
      continue;
    }
    const later = Date.parse(run.endedAt) - Date.parse(latest.endedAt);
    if (later > 0 || (later === 0 && Date.parse(run.startedAt) > Date.parse(latest.startedAt))) {
      latest = run;
    }
  }
  return latest;
}

type AlarmRunRow = AlarmRow & {
  folder_name: string | null;
  run_id: string;
  started_at: Date;
  ended_at: Date | null;
  ended_reason: 'completed' | 'stopped' | null;
};

const ALARM_COLUMNS = `
  a.id, a.folder_id, a.name, a.timezone, a.time_of_day,
  a.start_date, a.end_date, a.end_time, a.end_after_occurrences,
  a.end_time_of_day, a.repeat_every, a.repeat_unit, a.rule, a.starts_now,
  a.created_at, f.name AS folder_name
`;

const RUN_COLUMNS = `r.id AS run_id, r.started_at, r.ended_at, r.ended_reason, ${ALARM_COLUMNS}`;

interface SequenceRunRow {
  run_id: string;
  sequence_id: string;
  started_at: Date;
  ended_at: Date | null;
  ended_reason: 'completed' | 'stopped' | null;
  name: string;
  repeat_mode: 'once' | 'duration' | 'count';
  repeat_seconds: number | null;
  repeat_count: number | null;
  closing_text: string | null;
}

interface StepRow {
  id: string;
  sequence_id: string;
  position: number;
  kind: 'action' | 'pause';
  label: string;
  duration_seconds: number;
  speech_text: string | null;
}

const SEQUENCE_RUN_COLUMNS = `
  r.id AS run_id, r.sequence_id, r.started_at, r.ended_at, r.ended_reason,
  s.name, s.repeat_mode, s.repeat_seconds, s.repeat_count, s.closing_text
`;

const localOf = (at: Date, zone: string) =>
  DateTime.fromJSDate(at, { zone: 'utc' }).setZone(zone).toISO({ suppressMilliseconds: true }) ??
  at.toISOString();

function alarmLastRun(row: AlarmRunRow, plan: RingPlan): LastRun {
  const { endedAt, endedReason } = howItEnded(
    row.ended_at,
    row.ended_reason,
    lastRingAt(plan, row.started_at),
  );
  return {
    kind: 'alarm',
    runId: row.run_id,
    id: row.id,
    name: row.name,
    folderId: row.folder_id,
    folderName: row.folder_name,
    startedAt: row.started_at.toISOString(),
    endedAt: endedAt.toISOString(),
    endedReason,
    rings: {
      count: plan.count,
      rung: rungBy(plan, row.started_at, endedAt),
      everySeconds: plan.everySeconds,
    },
  };
}

/** The last runs of sequences, open ones that are over by the clock among them. */
async function sequenceLastRuns(userId: string, now: Date): Promise<LastRun[]> {
  const runs = (
    await query<SequenceRunRow>(
      `(SELECT ${SEQUENCE_RUN_COLUMNS}
          FROM sequence_runs r JOIN sequences s ON s.id = r.sequence_id
         WHERE r.user_id = $1 AND r.ended_at IS NULL)
       UNION ALL
       (SELECT ${SEQUENCE_RUN_COLUMNS}
          FROM sequence_runs r JOIN sequences s ON s.id = r.sequence_id
         WHERE r.user_id = $1 AND r.ended_at IS NOT NULL
         ORDER BY r.ended_at DESC
         LIMIT ${LAST_RUN_CANDIDATES})`,
      [userId],
    )
  ).rows;
  if (runs.length === 0) return [];

  const steps = (
    await query<StepRow>(
      `SELECT id, sequence_id, position, kind, label, duration_seconds, speech_text
         FROM sequence_steps WHERE sequence_id = ANY($1::uuid[]) ORDER BY position`,
      [[...new Set(runs.map((run) => run.sequence_id))]],
    )
  ).rows;

  const ended: LastRun[] = [];
  for (const run of runs) {
    const spec: SequenceSpec = {
      id: run.sequence_id,
      name: run.name,
      repeatMode: run.repeat_mode,
      repeatSeconds: run.repeat_seconds,
      repeatCount: run.repeat_count,
      closingText: run.closing_text,
      steps: steps
        .filter((step) => step.sequence_id === run.sequence_id)
        .map((step) => ({
          id: step.id,
          position: step.position,
          kind: step.kind,
          label: step.label,
          durationSeconds: step.duration_seconds,
          speechText: step.speech_text,
        })),
    };
    const naturalEnd = runEndsAt(spec, run.started_at);
    // Still running: the Running card has it.
    if (!run.ended_at && naturalEnd > now) continue;

    const { endedAt, endedReason } = howItEnded(run.ended_at, run.ended_reason, naturalEnd);
    ended.push({
      kind: 'sequence',
      runId: run.run_id,
      id: run.sequence_id,
      name: run.name,
      folderId: null,
      folderName: null,
      startedAt: run.started_at.toISOString(),
      endedAt: endedAt.toISOString(),
      endedReason,
      rings: null,
    });
  }
  return ended;
}

/**
 * Each alarm's latest ring in the last day, newest first, and the run that
 * ended last.
 *
 * An alarm's own rings count only while it is on, and only since it was
 * made: one turned off an hour ago rang before then, but whether it was on a
 * week ago is not kept. A run's rings count whether it is on or off, as play
 * rings either.
 */
export async function lookBack(
  userId: string,
  now: Date,
): Promise<{ rings: RecentRing[]; lastRun: LastRun | null }> {
  const from = new Date(now.getTime() - LOOK_BACK_MS);

  // Runs that sounded in the last day or are still open, and the last few to
  // end whenever that was: the two overlap, and the same run counts once.
  const runRows = (
    await query<AlarmRunRow>(
      `(SELECT ${RUN_COLUMNS}
          FROM alarm_runs r
          JOIN alarms a ON a.id = r.alarm_id
          LEFT JOIN folders f ON f.id = a.folder_id
         WHERE r.user_id = $1 AND (r.ended_at IS NULL OR r.ended_at >= $2))
       UNION
       (SELECT ${RUN_COLUMNS}
          FROM alarm_runs r
          JOIN alarms a ON a.id = r.alarm_id
          LEFT JOIN folders f ON f.id = a.folder_id
         WHERE r.user_id = $1 AND r.ended_at IS NOT NULL
         ORDER BY r.ended_at DESC
         LIMIT ${LAST_RUN_CANDIDATES})`,
      [userId, from],
    )
  ).rows;

  const runsOf = new Map<string, PastRun[]>();
  const rings: RecentRing[] = [];
  const lastRuns: LastRun[] = [];

  for (const row of runRows) {
    const plan = ringPlan(specFromRow(row));
    const run: PastRun = { startedAt: row.started_at, endedAt: row.ended_at, plan };
    runsOf.set(row.id, [...(runsOf.get(row.id) ?? []), run]);

    const ring = latestRunRing(run, from, now);
    if (ring) {
      rings.push({
        alarmId: row.id,
        alarmName: row.name,
        folderId: row.folder_id,
        folderName: row.folder_name,
        timezone: row.timezone,
        utc: ring.toISOString(),
        local: localOf(ring, row.timezone),
        played: true,
      });
    }

    // Over, whether or not the server has closed it yet.
    if (row.ended_at || hasRung(plan, row.started_at, now)) lastRuns.push(alarmLastRun(row, plan));
  }

  const alarms = (
    await query<AlarmRow & { folder_name: string | null }>(
      `SELECT ${ALARM_COLUMNS}
         FROM alarms a
         LEFT JOIN folders f ON f.id = a.folder_id
        WHERE a.user_id = $1 AND a.enabled = true`,
      [userId],
    )
  ).rows;

  for (const alarm of alarms) {
    const since = alarm.created_at > from ? alarm.created_at : from;
    const own = latestOwnRing(
      // Two local days at most, however dense.
      placedOccurrencesFor(specFromRow(alarm), { from: since, to: now, limit: 2 * MAX_PER_DAY }),
      runsOf.get(alarm.id) ?? [],
    );
    if (!own) continue;
    rings.push({
      alarmId: alarm.id,
      alarmName: alarm.name,
      folderId: alarm.folder_id,
      folderName: alarm.folder_name,
      timezone: alarm.timezone,
      utc: new Date(own.utc).toISOString(),
      local: own.local,
      played: false,
    });
  }

  lastRuns.push(...(await sequenceLastRuns(userId, now)));

  return {
    rings: newestEachAlarm(rings, MAX_RECENT_RINGS),
    lastRun: latestEnded(lastRuns) ?? null,
  };
}
