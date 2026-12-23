import { beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '../db/pool.js';
import type { RingPlan } from '../recurrence/engine.js';
import {
  MAX_RECENT_RINGS,
  heldUntil,
  howItEnded,
  latestEnded,
  latestOwnRing,
  latestRunRing,
  lookBack,
  newestEachAlarm,
  type PastRun,
} from './recent.js';

vi.mock('../db/pool.js', () => ({ query: vi.fn() }));

/**
 * The dashboard's look back, against the example play was decided from:
 * "every 45 minutes, three times", pressed at 13:10 in Toronto, rings at
 * 13:10, 13:55 and 14:40.
 */

const at = (iso: string) => new Date(iso);
const PRESSED = at('2026-12-17T18:10:00.000Z'); // 13:10 in Toronto
const threeTimes: RingPlan = { firstOffsetSeconds: 0, everySeconds: 2700, count: 3 };
const played = (endedAt: Date | null = null): PastRun => ({
  startedAt: PRESSED,
  endedAt,
  plan: threeTimes,
});

describe('a ring held by a run', () => {
  it('is held until the last ring', () => {
    expect(heldUntil(played())).toEqual(at('2026-12-17T19:40:00.000Z'));
  });

  it('is held only until the stop, for a run stopped before then', () => {
    const stopped = at('2026-12-17T18:30:00.000Z');
    expect(heldUntil(played(stopped))).toEqual(stopped);
  });

  it('leaves the latest of the alarm’s own rings that sounded', () => {
    const own = [
      { utc: '2026-12-17T18:00:00Z' },
      { utc: '2026-12-17T18:45:00Z' }, // during the run
      { utc: '2026-12-17T19:30:00Z' }, // during the run
    ];
    expect(latestOwnRing(own, [played()])).toEqual({ utc: '2026-12-17T18:00:00Z' });
    // Stopped at 18:30, so 19:30 rang after all.
    expect(latestOwnRing(own, [played(at('2026-12-17T18:30:00.000Z'))])).toEqual({
      utc: '2026-12-17T19:30:00Z',
    });
    expect(latestOwnRing(own, [])).toEqual({ utc: '2026-12-17T19:30:00Z' });
  });

  it('leaves nothing when every ring was held', () => {
    expect(latestOwnRing([{ utc: '2026-12-17T18:45:00Z' }], [played()])).toBeUndefined();
  });
});

describe('the latest ring of a run', () => {
  const dayAgo = at('2026-12-16T20:00:00.000Z');

  it('is the last to come due', () => {
    expect(latestRunRing(played(), dayAgo, at('2026-12-17T19:00:00.000Z'))).toEqual(
      at('2026-12-17T18:55:00.000Z'),
    );
    expect(latestRunRing(played(), dayAgo, at('2026-12-17T23:00:00.000Z'))).toEqual(
      at('2026-12-17T19:40:00.000Z'),
    );
  });

  it('is none after a stop', () => {
    const stopped = played(at('2026-12-17T18:20:00.000Z'));
    expect(latestRunRing(stopped, dayAgo, at('2026-12-17T23:00:00.000Z'))).toEqual(PRESSED);
  });

  it('is none before the first ring of an alarm made with Now', () => {
    const madeWithNow: PastRun = {
      startedAt: PRESSED,
      endedAt: null,
      plan: { ...threeTimes, firstOffsetSeconds: 2700 },
    };
    expect(latestRunRing(madeWithNow, dayAgo, at('2026-12-17T18:30:00.000Z'))).toBeUndefined();
  });

  it('is none when it came due before the window', () => {
    expect(latestRunRing(played(), at('2026-12-17T20:00:00.000Z'), at('2026-12-18T01:00:00.000Z')))
      .toBeUndefined();
  });
});

describe('each alarm’s latest ring', () => {
  it('lists each alarm once, at its latest, newest first', () => {
    const rings = [
      { alarmId: 'a', utc: '2026-12-17T14:00:00.000Z' },
      { alarmId: 'b', utc: '2026-12-17T19:15:00.000Z' },
      { alarmId: 'a', utc: '2026-12-17T19:40:00.000Z' },
    ];
    expect(newestEachAlarm(rings, MAX_RECENT_RINGS)).toEqual([
      { alarmId: 'a', utc: '2026-12-17T19:40:00.000Z' },
      { alarmId: 'b', utc: '2026-12-17T19:15:00.000Z' },
    ]);
  });

  it('lists no more than asked', () => {
    const rings = Array.from({ length: 12 }, (_, index) => ({
      alarmId: `alarm-${index}`,
      utc: new Date(Date.UTC(2026, 11, 17, index)).toISOString(),
    }));
    const listed = newestEachAlarm(rings, MAX_RECENT_RINGS);
    expect(listed).toHaveLength(MAX_RECENT_RINGS);
    expect(listed[0]?.alarmId).toBe('alarm-11');
  });
});

describe('how a run ended', () => {
  const lastRing = at('2026-12-17T19:40:00.000Z');

  it('ended at its last ring, however long before the server closed it', () => {
    expect(howItEnded(at('2026-12-17T23:00:00.000Z'), 'completed', lastRing)).toEqual({
      endedAt: lastRing,
      endedReason: 'completed',
    });
  });

  it('ended at its last ring while it is still open', () => {
    expect(howItEnded(null, null, lastRing)).toEqual({
      endedAt: lastRing,
      endedReason: 'completed',
    });
  });

  it('ended at the stop, when it was stopped first', () => {
    const stopped = at('2026-12-17T18:30:00.000Z');
    expect(howItEnded(stopped, 'stopped', lastRing)).toEqual({
      endedAt: stopped,
      endedReason: 'stopped',
    });
  });

  it('completed, when the stop came after its last ring anyway', () => {
    expect(howItEnded(at('2026-12-17T19:40:10.000Z'), 'stopped', lastRing)).toEqual({
      endedAt: lastRing,
      endedReason: 'completed',
    });
  });

  it('is the one that ended last, or of two together the one started later', () => {
    const runs = [
      { id: 1, startedAt: '2026-12-17T10:00:00.000Z', endedAt: '2026-12-17T12:00:00.000Z' },
      { id: 2, startedAt: '2026-12-17T11:00:00.000Z', endedAt: '2026-12-17T12:00:00.000Z' },
      { id: 3, startedAt: '2026-12-17T08:00:00.000Z', endedAt: '2026-12-17T11:00:00.000Z' },
    ];
    expect(latestEnded(runs)?.id).toBe(2);
    expect(latestEnded([])).toBeUndefined();
  });
});

describe('the look back', () => {
  const NOW = at('2026-12-17T19:50:00.000Z'); // 14:50 in Toronto
  const LONG_AGO = at('2026-11-01T12:00:00.000Z');

  const alarm = (id: string, overrides: Record<string, unknown> = {}) => ({
    id,
    folder_id: null,
    folder_name: null,
    name: id,
    timezone: 'America/Toronto',
    time_of_day: '09:00',
    start_date: '2026-11-01',
    end_date: null,
    end_time: null,
    end_after_occurrences: null,
    end_time_of_day: null,
    repeat_every: null,
    repeat_unit: null,
    rule: { type: 'daily' },
    starts_now: false,
    created_at: LONG_AGO,
    ...overrides,
  });

  const everyDay = alarm('Every day');
  const work = alarm('Work day', {
    end_time_of_day: '17:00',
    repeat_every: 45,
    repeat_unit: 'minutes',
    folder_id: '00000000-0000-4000-8000-000000000001',
    folder_name: 'Work',
  });
  // Made at 14:00 today, after its 09:00 would have rung.
  const madeToday = alarm('Made today', { created_at: at('2026-12-17T19:00:00.000Z') });
  // Off, so only play rings it: "every 45 minutes, three times" from 13:10.
  const sitUps = alarm('Ten sit-ups', {
    time_of_day: '13:10',
    end_time_of_day: '14:40',
    repeat_every: 45,
    repeat_unit: 'minutes',
  });

  const tables: Record<string, unknown[]> = {};
  beforeEach(() => {
    tables.alarm_runs = [];
    tables.alarms = [everyDay, work, madeToday];
    tables.sequence_runs = [];
    tables.sequence_steps = [];
    vi.mocked(query).mockReset();
    vi.mocked(query).mockImplementation(async (sql: string) => {
      const table = ['alarm_runs', 'sequence_runs', 'sequence_steps', 'alarms'].find((name) =>
        new RegExp(`FROM ${name}\\b`).test(sql),
      );
      return { rows: tables[table ?? ''] ?? [] } as never;
    });
  });

  it('lists each alarm’s latest ring, newest first, none from before it was made', async () => {
    const { rings, lastRun } = await lookBack('user', NOW);
    expect(rings.map((ring) => [ring.alarmName, ring.utc, ring.played])).toEqual([
      ['Work day', '2026-12-17T19:15:00.000Z', false], // 14:15
      ['Every day', '2026-12-17T14:00:00.000Z', false], // 09:00
    ]);
    expect(rings[0]).toMatchObject({ folderName: 'Work', local: '2026-12-17T14:15:00-05:00' });
    expect(lastRun).toBeNull();
  });

  it('counts a press of play, on or off, and the run that ended last', async () => {
    tables.alarm_runs = [
      { ...sitUps, run_id: 'run-1', started_at: PRESSED, ended_at: null, ended_reason: null },
    ];
    const { rings, lastRun } = await lookBack('user', NOW);
    expect(rings[0]).toMatchObject({
      alarmName: 'Ten sit-ups',
      utc: '2026-12-17T19:40:00.000Z',
      local: '2026-12-17T14:40:00-05:00',
      played: true,
    });
    // Its last ring is past, so it is over, though not yet closed.
    expect(lastRun).toEqual({
      kind: 'alarm',
      runId: 'run-1',
      id: 'Ten sit-ups',
      name: 'Ten sit-ups',
      folderId: null,
      folderName: null,
      startedAt: '2026-12-17T18:10:00.000Z',
      endedAt: '2026-12-17T19:40:00.000Z',
      endedReason: 'completed',
      rings: { count: 3, rung: 3, everySeconds: 2700 },
    });
  });

  it('holds an alarm’s own rings while it plays', async () => {
    tables.alarm_runs = [
      {
        ...work,
        run_id: 'run-2',
        started_at: at('2026-12-17T19:00:00.000Z'), // 14:00, every 45 minutes until 17:00
        ended_at: null,
        ended_reason: null,
      },
    ];
    const { rings, lastRun } = await lookBack('user', NOW);
    // Its own 14:15 waits; the run rang at 14:00 and 14:45.
    expect(rings[0]).toMatchObject({
      alarmName: 'Work day',
      utc: '2026-12-17T19:45:00.000Z',
      played: true,
    });
    expect(rings.filter((ring) => ring.alarmName === 'Work day')).toHaveLength(1);
    // Still playing, so not the last run.
    expect(lastRun).toBeNull();
  });

  it('weighs a sequence’s run with an alarm’s', async () => {
    tables.alarm_runs = [
      {
        ...sitUps,
        run_id: 'run-1',
        started_at: PRESSED,
        ended_at: at('2026-12-17T18:30:00.000Z'),
        ended_reason: 'stopped',
      },
    ];
    tables.sequence_runs = [
      {
        run_id: 'run-3',
        sequence_id: 'stretch',
        started_at: at('2026-12-17T19:00:00.000Z'),
        ended_at: at('2026-12-17T19:45:00.000Z'), // closed when next read
        ended_reason: 'completed',
        name: 'Morning stretch',
        repeat_mode: 'once',
        repeat_seconds: null,
        repeat_count: null,
        closing_text: null,
      },
    ];
    const step = (id: string, position: number, kind: string, seconds: number) => ({
      id,
      sequence_id: 'stretch',
      position,
      kind,
      label: id,
      duration_seconds: seconds,
      speech_text: null,
    });
    tables.sequence_steps = [step('Back', 1, 'action', 30), step('Rest', 2, 'pause', 10)];
    const { lastRun } = await lookBack('user', NOW);
    expect(lastRun).toMatchObject({
      kind: 'sequence',
      id: 'stretch',
      name: 'Morning stretch',
      endedAt: '2026-12-17T19:00:40.000Z',
      endedReason: 'completed',
      rings: null,
    });
  });
});
