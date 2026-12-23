/**
 * Expanding a run of an alarm - one press of play - into the instants it
 * rings at.
 *
 * The recurrence engine says which rings make up one day of the alarm
 * (`ringPlan`); this lays them out from the moment play was pressed. It is the
 * same arithmetic as a sequence's steps: an offset in seconds added to an
 * instant, with no calendar, zone or clock change in it.
 *
 * Pure, like the sequence engine, so it can be tested without a database, a
 * browser or a clock.
 */
import type { RingPlan } from '../recurrence/engine.js';

/**
 * How long a run stays open after its last ring.
 *
 * A ring is handed to the browser by its poll, and the poll after a press of
 * play arrives a moment after the press. A run that closed at its last ring
 * would close before an alarm that rings once had rung at all. The same
 * reach into the past as a sequence's steps get, for the same reason.
 */
export const RUN_GRACE_MS = 30_000;

/** The ceiling on how many rings one answer lists, as for a sequence's steps. */
export const MAX_RUN_RINGS = 2000;

export interface RunRing {
  /** 1-based place in the run. */
  index: number;
  /** How many rings the run has in all. */
  count: number;
  /** Seconds after the press. */
  offsetSeconds: number;
  /** The instant it rings, as an ISO string in UTC. */
  utc: string;
}

export interface RunWindow {
  /** Only rings at or after this instant. */
  from: Date;
  /** Only rings at or before this instant. */
  to?: Date;
  limit?: number;
}

/** Seconds after the press at which the ring in `index` (from 1) rings. */
function offsetOf(plan: RingPlan, index: number): number {
  return plan.firstOffsetSeconds + (index - 1) * (plan.everySeconds ?? 0);
}

/** When the run's first ring is due. */
export function firstRingAt(plan: RingPlan, startedAt: Date): Date {
  return new Date(startedAt.getTime() + plan.firstOffsetSeconds * 1000);
}

/** When its last ring is due, which is when the run is over. */
export function lastRingAt(plan: RingPlan, startedAt: Date): Date {
  return new Date(startedAt.getTime() + offsetOf(plan, Math.max(1, plan.count)) * 1000);
}

/** Every ring has come due: playing it again starts a new run. */
export function hasRung(plan: RingPlan, startedAt: Date, now: Date): boolean {
  return plan.count === 0 || now.getTime() >= lastRingAt(plan, startedAt).getTime();
}

/** Over for long enough that no poll still needs its last ring: closed when read. */
export function canClose(plan: RingPlan, startedAt: Date, now: Date): boolean {
  return now.getTime() >= lastRingAt(plan, startedAt).getTime() + RUN_GRACE_MS;
}

/** When the ring in `index` (from 1) is due. */
export function ringAt(plan: RingPlan, startedAt: Date, index: number): Date {
  return new Date(startedAt.getTime() + offsetOf(plan, index) * 1000);
}

/**
 * How many of a run's rings had come due by `until`: all of them once its
 * last ring is past, and fewer for a run stopped before then.
 */
export function rungBy(plan: RingPlan, startedAt: Date, until: Date): number {
  if (plan.count === 0) return 0;
  const elapsed = (until.getTime() - startedAt.getTime()) / 1000;
  if (elapsed < plan.firstOffsetSeconds) return 0;
  if (!plan.everySeconds) return 1;
  return Math.min(
    plan.count,
    Math.floor((elapsed - plan.firstOffsetSeconds) / plan.everySeconds) + 1,
  );
}

/**
 * The rings of a run that fall in the window, in order.
 *
 * Found by arithmetic rather than by walking from the press, so a long run
 * asked about near its end costs no more than one asked about at the start.
 */
export function runRingsFor(plan: RingPlan, startedAt: Date, window: RunWindow): RunRing[] {
  if (plan.count === 0) return [];

  const origin = startedAt.getTime();
  const limit = Math.min(window.limit ?? MAX_RUN_RINGS, MAX_RUN_RINGS);
  const fromOffset = (window.from.getTime() - origin) / 1000;
  const toOffset = window.to ? (window.to.getTime() - origin) / 1000 : Number.POSITIVE_INFINITY;

  // The first ring at or after the window opens.
  const every = plan.everySeconds;
  let index = 1;
  if (every && fromOffset > plan.firstOffsetSeconds) {
    index = Math.ceil((fromOffset - plan.firstOffsetSeconds) / every) + 1;
  }

  const rings: RunRing[] = [];
  for (; index <= plan.count && rings.length < limit; index += 1) {
    const offsetSeconds = offsetOf(plan, index);
    if (offsetSeconds > toOffset) break;
    if (offsetSeconds < fromOffset) continue;
    rings.push({
      index,
      count: plan.count,
      offsetSeconds,
      utc: new Date(origin + offsetSeconds * 1000).toISOString(),
    });
    if (!every) break;
  }
  return rings;
}
