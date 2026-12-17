/**
 * Alarms that are playing: one press of play each, kept in alarm_runs.
 *
 * Play starts an alarm as if now were its start time (CLAUDE.md, "The
 * signed-in app"). The rings of a run come from the alarm as it is now
 * (`ringPlan`), laid out from the press (`runRingsFor`); only the press itself
 * is stored.
 */
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { isUniqueViolation, query } from '../db/pool.js';
import { conflict } from '../errors.js';
import { ringPlan, type RingPlan } from '../recurrence/engine.js';
import {
  RUN_GRACE_MS,
  canClose,
  firstRingAt,
  hasRung,
  lastRingAt,
  runRingsFor,
} from '../runs/engine.js';
import type { AlarmRun } from '../schemas/alarms.js';
import { specFromRow } from './conflicts.js';
import type { AlarmRow } from './mappers.js';

type PlayingAlarmRow = AlarmRow & { folder_name: string | null };

/** An alarm that is playing: the press, the alarm, and the rings between. */
export interface Playing {
  runId: string;
  startedAt: Date;
  plan: RingPlan;
  alarm: PlayingAlarmRow;
}

const COLUMNS = `
  r.id AS run_id, r.started_at,
  a.id, a.folder_id, a.name, a.note, a.enabled, a.time_of_day, a.timezone,
  a.start_date, a.end_date, a.end_time, a.end_after_occurrences,
  a.speech_text, a.speech_final_text, a.speech_voice,
  a.end_time_of_day, a.repeat_every, a.repeat_unit,
  a.rule, a.self_destruct, a.starts_now, a.created_at, a.updated_at,
  f.name AS folder_name
`;

/**
 * The caller's alarms that are playing, or the one given.
 *
 * Also where a run ends by itself, as a sequence's does: the browser that
 * pressed play may be closed long before the last ring, so the server closes
 * a run once its last ring is far enough past that no poll still needs it.
 */
export async function playingAlarms(
  userId: string,
  now: Date,
  alarmId?: string,
): Promise<Playing[]> {
  const rows = (
    await query<PlayingAlarmRow & { run_id: string; started_at: Date }>(
      `SELECT ${COLUMNS}
         FROM alarm_runs r
         JOIN alarms a ON a.id = r.alarm_id
         LEFT JOIN folders f ON f.id = a.folder_id
        WHERE r.user_id = $1 AND r.ended_at IS NULL${alarmId ? ' AND r.alarm_id = $2' : ''}`,
      alarmId ? [userId, alarmId] : [userId],
    )
  ).rows;

  const open: Playing[] = [];
  const finished: string[] = [];

  for (const { run_id: runId, started_at: startedAt, ...alarm } of rows) {
    const plan = ringPlan(specFromRow(alarm));
    if (canClose(plan, startedAt, now)) finished.push(runId);
    else open.push({ runId, startedAt, plan, alarm });
  }

  if (finished.length > 0) {
    await query(
      `UPDATE alarm_runs
          SET ended_at = $2, ended_reason = 'completed'
        WHERE id = ANY($1::uuid[]) AND ended_at IS NULL`,
      [finished, now],
    );
  }

  return open.sort((left, right) => left.startedAt.getTime() - right.startedAt.getTime());
}

export function toAlarmRun(playing: Playing): AlarmRun {
  const { alarm, plan, startedAt } = playing;
  return {
    id: playing.runId,
    alarmId: alarm.id,
    alarmName: alarm.name,
    folderId: alarm.folder_id,
    folderName: alarm.folder_name,
    startedAt: startedAt.toISOString(),
    firstRingAt: firstRingAt(plan, startedAt).toISOString(),
    everySeconds: plan.everySeconds,
    ringCount: plan.count,
    endsAt: lastRingAt(plan, startedAt).toISOString(),
  };
}

/**
 * The rings due in the window, for the browser's scheduler.
 *
 * The window reaches back a moment, as it does for a sequence's steps: an
 * alarm set for a time rings at the press, and the poll that follows the
 * press arrives after it.
 */
export function ringsDue(playing: Playing[], now: Date, until: Date) {
  const from = new Date(now.getTime() - RUN_GRACE_MS);

  return playing
    .flatMap(({ runId, startedAt, plan, alarm }) =>
      runRingsFor(plan, startedAt, { from, to: until }).map((ring) => ({
        runId,
        alarmId: alarm.id,
        alarmName: alarm.name,
        folderId: alarm.folder_id,
        folderName: alarm.folder_name,
        timezone: alarm.timezone,
        note: alarm.note,
        speechText: alarm.speech_text,
        speechFinalText: alarm.speech_final_text,
        speechVoice: alarm.speech_voice,
        indexInRun: ring.index,
        countInRun: ring.count,
        utc: ring.utc,
        local: DateTime.fromISO(ring.utc, { zone: 'utc' })
          .setZone(alarm.timezone)
          .toISO({ suppressMilliseconds: true })!,
      })),
    )
    .sort((left, right) => left.utc.localeCompare(right.utc));
}

/**
 * Whether an alarm's own ring, at `utc`, waits for the alarm to finish
 * playing: from the press to its last ring, only the run rings, or the two
 * would interleave.
 */
export function heldByRun(playing: Playing | undefined, utc: string): boolean {
  if (!playing) return false;
  const at = Date.parse(utc);
  return (
    at >= playing.startedAt.getTime() &&
    at <= lastRingAt(playing.plan, playing.startedAt).getTime()
  );
}

/**
 * Plays an alarm from `now`.
 *
 * An alarm already playing is a conflict, as a sequence's second Activate is,
 * until every ring of its run has come due: then playing it again starts it
 * afresh.
 */
export async function startRun(userId: string, alarm: AlarmRow, now: Date): Promise<Playing> {
  const [current] = await playingAlarms(userId, now, alarm.id);
  if (current) {
    if (!hasRung(current.plan, current.startedAt, now)) {
      throw conflict('That alarm is already playing.', {
        details: { runId: current.runId, startedAt: current.startedAt.toISOString() },
      });
    }
    await query(
      `UPDATE alarm_runs SET ended_at = GREATEST($2, started_at), ended_reason = 'completed'
        WHERE id = $1 AND ended_at IS NULL`,
      [current.runId, now],
    );
  }

  // Only a Now alarm whose window holds no ring after its start, which saving
  // one now refuses.
  if (ringPlan(specFromRow(alarm)).count === 0) {
    throw conflict('That alarm has nothing to ring.');
  }

  const runId = randomUUID();
  try {
    await query(
      `INSERT INTO alarm_runs (id, alarm_id, user_id, started_at) VALUES ($1, $2, $3, $4)`,
      [runId, alarm.id, userId, now],
    );
  } catch (error) {
    // Another press got there between the check and the insert: a double
    // click, or two tabs. There is one run, which is what both wanted.
    if (isUniqueViolation(error)) throw conflict('That alarm is already playing.');
    throw error;
  }

  const [started] = await playingAlarms(userId, now, alarm.id);
  return started!;
}

/**
 * Stops an alarm playing. One that is not playing is left alone.
 *
 * Never ended before it started: the test clock (T-02) can be pinned earlier
 * than a run's press, and the table refuses a run that ends before it began.
 */
export async function stopRun(userId: string, alarmId: string, now: Date): Promise<void> {
  await query(
    `UPDATE alarm_runs SET ended_at = GREATEST($3, started_at), ended_reason = 'stopped'
      WHERE alarm_id = $1 AND user_id = $2 AND ended_at IS NULL`,
    [alarmId, userId, now],
  );
}
