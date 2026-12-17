import type { AlarmRun } from '../api/types';

export interface AlarmRunProgress {
  /** Rings that have rung so far, from 0. */
  rung: number;
  ringCount: number;
  /** The ring being waited for, from 1. */
  nextIndex: number;
  nextAt: Date;
  /** When the wait for it began: the press, or the ring before it. */
  sinceAt: Date;
  /** How far that wait has gone, from 0 to 1. */
  gone: number;
  endsAt: Date;
}

/**
 * Where a playing alarm has got to, by the server's own timing (`runRingsFor`
 * in the API's run engine): the first ring at `firstRingAt`, then one every
 * `everySeconds`.
 *
 * Undefined once its last ring has rung, which for an alarm that rings once
 * is the press itself: the server keeps the run a moment longer, so its poll
 * can still hand over that ring, but there is nothing left to wait for.
 */
export function alarmRunProgress(run: AlarmRun, now: Date): AlarmRunProgress | undefined {
  const startedAt = Date.parse(run.startedAt);
  const first = Date.parse(run.firstRingAt);
  const endsAt = Date.parse(run.endsAt);
  const every = (run.everySeconds ?? 0) * 1000;
  if ([startedAt, first, endsAt].some(Number.isNaN) || run.ringCount < 1) return undefined;
  // Never before the press: a device clock behind the server's, or a clock
  // read a moment before the run arrived, reads as the press itself. So an
  // alarm that rings once, at the press, is never shown as still to ring.
  const at = Math.max(now.getTime(), startedAt);

  let rung = 0;
  if (at >= first) rung = every > 0 ? Math.floor((at - first) / every) + 1 : 1;
  rung = Math.min(rung, run.ringCount);
  if (rung >= run.ringCount) return undefined;

  const nextAt = first + rung * every;
  const sinceAt = rung === 0 ? startedAt : first + (rung - 1) * every;
  const span = nextAt - sinceAt;

  return {
    rung,
    ringCount: run.ringCount,
    nextIndex: rung + 1,
    nextAt: new Date(nextAt),
    sinceAt: new Date(sinceAt),
    gone: span > 0 ? Math.min(1, Math.max(0, (at - sinceAt) / span)) : 1,
    endsAt: new Date(endsAt),
  };
}

/** Whether it still has a ring to come: what makes play a stop. */
export function isPlaying(run: AlarmRun | undefined, now: Date): boolean {
  return run !== undefined && alarmRunProgress(run, now) !== undefined;
}
