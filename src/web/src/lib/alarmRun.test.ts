import { describe, expect, it } from 'vitest';
import type { AlarmRun } from '../api/types';
import { alarmRunProgress, isPlaying } from './alarmRun';

/**
 * "Every 45 minutes, three times", pressed at 13:10 (18:10 UTC): set for a
 * time it rings at 13:10, 13:55 and 14:40; made with Now, at 13:55, 14:40 and
 * 15:25.
 */
const run = (overrides: Partial<AlarmRun> = {}): AlarmRun => ({
  id: 'run',
  alarmId: 'alarm',
  alarmName: 'Stand up',
  folderId: null,
  folderName: null,
  startedAt: '2026-12-17T18:10:00.000Z',
  firstRingAt: '2026-12-17T18:10:00.000Z',
  everySeconds: 2700,
  ringCount: 3,
  endsAt: '2026-12-17T19:40:00.000Z',
  ...overrides,
});

const madeWithNow = run({
  firstRingAt: '2026-12-17T18:55:00.000Z',
  endsAt: '2026-12-17T20:25:00.000Z',
});

const at = (iso: string) => new Date(iso);

describe('alarmRunProgress', () => {
  it('has rung once just after the press when set for a time', () => {
    const progress = alarmRunProgress(run(), at('2026-12-17T18:10:30Z'));
    expect(progress?.rung).toBe(1);
    expect(progress?.nextIndex).toBe(2);
    expect(progress?.nextAt.toISOString()).toBe('2026-12-17T18:55:00.000Z');
    expect(progress?.sinceAt.toISOString()).toBe('2026-12-17T18:10:00.000Z');
  });

  it('waits from the press for the first ring when made with Now', () => {
    const progress = alarmRunProgress(madeWithNow, at('2026-12-17T18:32:30Z'));
    expect(progress?.rung).toBe(0);
    expect(progress?.nextIndex).toBe(1);
    expect(progress?.nextAt.toISOString()).toBe('2026-12-17T18:55:00.000Z');
    expect(progress?.gone).toBeCloseTo(0.5);
  });

  it('moves on at each ring', () => {
    const progress = alarmRunProgress(run(), at('2026-12-17T18:55:00Z'));
    expect(progress?.rung).toBe(2);
    expect(progress?.nextIndex).toBe(3);
    expect(progress?.nextAt.toISOString()).toBe('2026-12-17T19:40:00.000Z');
  });

  it('is over once the last ring has rung', () => {
    expect(alarmRunProgress(run(), at('2026-12-17T19:40:00Z'))).toBeUndefined();
  });

  it('is over at the press for an alarm that rings once', () => {
    const once = run({ everySeconds: null, ringCount: 1, endsAt: '2026-12-17T18:10:00.000Z' });
    expect(alarmRunProgress(once, at('2026-12-17T18:10:00.200Z'))).toBeUndefined();
    // Read by a clock a few seconds behind, it is over all the same.
    expect(alarmRunProgress(once, at('2026-12-17T18:09:55Z'))).toBeUndefined();
  });

  it('reads a device clock behind the server as the very start', () => {
    const progress = alarmRunProgress(madeWithNow, at('2026-12-17T18:09:58Z'));
    expect(progress?.rung).toBe(0);
    expect(progress?.gone).toBe(0);
  });
});

describe('isPlaying', () => {
  it('is playing while a ring is still to come', () => {
    expect(isPlaying(run(), at('2026-12-17T19:00:00Z'))).toBe(true);
    expect(isPlaying(run(), at('2026-12-17T19:41:00Z'))).toBe(false);
    expect(isPlaying(undefined, at('2026-12-17T19:00:00Z'))).toBe(false);
  });
});
