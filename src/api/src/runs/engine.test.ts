import { describe, expect, it } from 'vitest';
import type { RingPlan } from '../recurrence/engine.js';
import {
  MAX_RUN_RINGS,
  RUN_GRACE_MS,
  canClose,
  firstRingAt,
  hasRung,
  lastRingAt,
  ringAt,
  rungBy,
  runRingsFor,
} from './engine.js';

/**
 * A run of an alarm, laid out from the press of play, against the examples it
 * was decided from: "every 45 minutes, three times", pressed at 13:10, rings
 * at 13:10, 13:55 and 14:40 when the alarm is set for a time, and at 13:55,
 * 14:40 and 15:25 when it was made with Now.
 */

const PRESSED = new Date('2026-12-17T18:10:00.000Z'); // 13:10 in Toronto
const at = (iso: string) => new Date(iso);
const times = (rings: { utc: string }[]) => rings.map((ring) => ring.utc);

const setForATime: RingPlan = { firstOffsetSeconds: 0, everySeconds: 2700, count: 3 };
const madeWithNow: RingPlan = { firstOffsetSeconds: 2700, everySeconds: 2700, count: 3 };
const once: RingPlan = { firstOffsetSeconds: 0, everySeconds: null, count: 1 };

describe('runRingsFor', () => {
  it('rings at the press when the alarm is set for a time', () => {
    const rings = runRingsFor(setForATime, PRESSED, { from: PRESSED });
    expect(times(rings)).toEqual([
      '2026-12-17T18:10:00.000Z',
      '2026-12-17T18:55:00.000Z',
      '2026-12-17T19:40:00.000Z',
    ]);
    expect(rings.map((ring) => [ring.index, ring.count])).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('waits one interval when the alarm was made with Now', () => {
    expect(times(runRingsFor(madeWithNow, PRESSED, { from: PRESSED }))).toEqual([
      '2026-12-17T18:55:00.000Z',
      '2026-12-17T19:40:00.000Z',
      '2026-12-17T20:25:00.000Z',
    ]);
  });

  it('rings once, at the press, for an alarm that does not repeat', () => {
    expect(times(runRingsFor(once, PRESSED, { from: PRESSED }))).toEqual([
      '2026-12-17T18:10:00.000Z',
    ]);
  });

  it('still hands over the ring at the press to a poll that arrives a moment later', () => {
    // The browser's poll comes after the press; its window reaches back.
    const poll = new Date(PRESSED.getTime() + 400);
    const from = new Date(poll.getTime() - RUN_GRACE_MS);
    expect(times(runRingsFor(once, PRESSED, { from }))).toEqual(['2026-12-17T18:10:00.000Z']);
  });

  it('finds the rings left from partway through, keeping their places', () => {
    const rings = runRingsFor(setForATime, PRESSED, { from: at('2026-12-17T18:56:00Z') });
    expect(rings.map((ring) => [ring.utc, ring.index])).toEqual([
      ['2026-12-17T19:40:00.000Z', 3],
    ]);
  });

  it('stops at the end of the window', () => {
    const rings = runRingsFor(setForATime, PRESSED, {
      from: PRESSED,
      to: at('2026-12-17T19:00:00Z'),
    });
    expect(times(rings)).toEqual(['2026-12-17T18:10:00.000Z', '2026-12-17T18:55:00.000Z']);
  });

  it('gives nothing once every ring is past', () => {
    expect(runRingsFor(setForATime, PRESSED, { from: at('2026-12-17T20:00:00Z') })).toEqual([]);
  });

  it('gives nothing for a plan with nothing to ring', () => {
    const empty: RingPlan = { firstOffsetSeconds: 0, everySeconds: null, count: 0 };
    expect(runRingsFor(empty, PRESSED, { from: PRESSED })).toEqual([]);
  });

  it('lists no more than its ceiling, however dense the run', () => {
    const everySecond: RingPlan = { firstOffsetSeconds: 0, everySeconds: 1, count: 4000 };
    expect(runRingsFor(everySecond, PRESSED, { from: PRESSED })).toHaveLength(MAX_RUN_RINGS);
    expect(runRingsFor(everySecond, PRESSED, { from: PRESSED, limit: 5 })).toHaveLength(5);
  });
});

describe('the length of a run', () => {
  it('starts at its first ring and ends at its last', () => {
    expect(firstRingAt(madeWithNow, PRESSED).toISOString()).toBe('2026-12-17T18:55:00.000Z');
    expect(lastRingAt(madeWithNow, PRESSED).toISOString()).toBe('2026-12-17T20:25:00.000Z');
    expect(lastRingAt(once, PRESSED).toISOString()).toBe('2026-12-17T18:10:00.000Z');
  });

  it('has rung once its last ring is due', () => {
    expect(hasRung(setForATime, PRESSED, at('2026-12-17T19:39:59Z'))).toBe(false);
    expect(hasRung(setForATime, PRESSED, at('2026-12-17T19:40:00Z'))).toBe(true);
    expect(hasRung(once, PRESSED, PRESSED)).toBe(true);
  });

  it('closes only once a poll no longer needs its last ring', () => {
    const last = lastRingAt(setForATime, PRESSED).getTime();
    expect(canClose(setForATime, PRESSED, new Date(last + RUN_GRACE_MS - 1))).toBe(false);
    expect(canClose(setForATime, PRESSED, new Date(last + RUN_GRACE_MS))).toBe(true);
  });
});

describe('how far a run got', () => {
  it('knows when each ring is due', () => {
    expect(ringAt(setForATime, PRESSED, 1)).toEqual(PRESSED);
    expect(ringAt(madeWithNow, PRESSED, 3)).toEqual(at('2026-12-17T20:25:00.000Z'));
  });

  it('counts the rings that came due', () => {
    expect(rungBy(setForATime, PRESSED, PRESSED)).toBe(1);
    expect(rungBy(setForATime, PRESSED, at('2026-12-17T18:54:59.000Z'))).toBe(1);
    expect(rungBy(setForATime, PRESSED, at('2026-12-17T18:55:00.000Z'))).toBe(2);
    expect(rungBy(setForATime, PRESSED, at('2026-12-18T00:00:00.000Z'))).toBe(3);
  });

  it('counts none before the first ring of an alarm made with Now', () => {
    expect(rungBy(madeWithNow, PRESSED, at('2026-12-17T18:40:00.000Z'))).toBe(0);
    expect(rungBy(madeWithNow, PRESSED, at('2026-12-17T18:55:00.000Z'))).toBe(1);
  });

  it('counts one for an alarm that rings once, and none for a plan with nothing to ring', () => {
    expect(rungBy(once, PRESSED, at('2026-12-18T00:00:00.000Z'))).toBe(1);
    expect(rungBy({ ...once, count: 0 }, PRESSED, PRESSED)).toBe(0);
  });
});
