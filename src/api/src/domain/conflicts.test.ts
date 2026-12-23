import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clock } from '../clock.js';
import { query } from '../db/pool.js';
import type { ScheduleSpec } from '../recurrence/engine.js';
import { MAX_LISTED_COLLISIONS, conflictsFor, findCollision } from './conflicts.js';
import type { AlarmRow } from './mappers.js';

vi.mock('../db/pool.js', () => ({ query: vi.fn() }));

/**
 * R-08 before Create, against the case it was decided from: the owner's "123",
 * every minute from 17:32 to 17:55, and a second alarm in no group, made with
 * Now at 17:35, every 10 minutes until 17:55. Now's 17:35 is silent, so the
 * two would share 17:45 and 17:55, every day.
 */

const NOW = new Date('2026-12-22T22:35:30.000Z'); // 17:35:30 in Toronto

function alarm(id: string, name: string, schedule: Partial<AlarmRow>): AlarmRow {
  return {
    id,
    folder_id: null,
    name,
    note: null,
    enabled: true,
    time_of_day: '07:00',
    timezone: 'America/Toronto',
    start_date: '2026-12-22',
    end_date: null,
    end_time: null,
    end_after_occurrences: null,
    speech_text: null,
    speech_final_text: null,
    speech_voice: null,
    end_time_of_day: null,
    repeat_every: null,
    repeat_unit: null,
    rule: { type: 'daily' },
    self_destruct: false,
    starts_now: false,
    created_at: NOW,
    updated_at: NOW,
    ...schedule,
  };
}

const everyMinute = alarm('00000000-0000-4000-8000-000000000123', '123', {
  time_of_day: '17:32',
  end_time_of_day: '17:55',
  repeat_every: 1,
  repeat_unit: 'minutes',
});

const madeWithNow: ScheduleSpec = {
  timeOfDay: '17:35',
  timezone: 'America/Toronto',
  startDate: '2026-12-22',
  endDate: null,
  endTime: null,
  endAfterOccurrences: null,
  endTimeOfDay: '17:55',
  repeatEvery: 10,
  repeatUnit: 'minutes',
  rule: { type: 'daily' },
  startsNow: true,
};

const siblings: AlarmRow[] = [];

beforeEach(() => {
  clock.setFixed(NOW);
  siblings.length = 0;
  vi.mocked(query).mockReset();
  vi.mocked(query).mockImplementation(async () => ({ rows: siblings }) as never);
});

afterEach(() => clock.release());

describe('the alarms a schedule would ring at the same moment as', () => {
  it('names the other alarm, and where they meet: not Now’s silent start', async () => {
    siblings.push(everyMinute);
    const [conflict, ...rest] = await conflictsFor('user', null, madeWithNow);
    expect(rest).toEqual([]);
    expect(conflict).toMatchObject({ alarmId: everyMinute.id, alarmName: '123' });
    expect(conflict!.collisions.slice(0, 3)).toEqual([
      { utc: '2026-12-22T22:45:00Z', local: '2026-12-22T17:45:00-05:00' },
      { utc: '2026-12-22T22:55:00Z', local: '2026-12-22T17:55:00-05:00' },
      { utc: '2026-12-23T22:45:00Z', local: '2026-12-23T17:45:00-05:00' },
    ]);
  });

  it('counts every instant in the 90 days, and lists the first of them', async () => {
    siblings.push(everyMinute);
    const [conflict] = await conflictsFor('user', null, madeWithNow);
    // Two a day, 22 December to 22 March. That is 91 days of them, because
    // Toronto's clocks go forward on 14 March, so on the 22nd its 17:45 and
    // 17:55 come an hour sooner, inside the window's 90 days.
    expect(conflict!.collisionCount).toBe(182);
    expect(conflict!.collisions).toHaveLength(MAX_LISTED_COLLISIONS);
  });

  it('leaves out an alarm that shares nothing, and puts the earliest first', async () => {
    const atSeven = alarm('00000000-0000-4000-8000-000000000007', 'Seven', {});
    const atNoon = alarm('00000000-0000-4000-8000-000000000012', 'Noon', { time_of_day: '12:00' });
    const late = alarm('00000000-0000-4000-8000-000000000002', 'Late', {
      time_of_day: '17:55',
      start_date: '2026-12-25',
    });
    siblings.push(atSeven, atNoon, late, everyMinute);

    const conflicts = await conflictsFor('user', null, madeWithNow);
    expect(conflicts.map((conflict) => [conflict.alarmName, conflict.collisions[0]!.utc])).toEqual([
      ['123', '2026-12-22T22:45:00Z'],
      ['Late', '2026-12-25T22:55:00Z'],
    ]);
  });

  it('is what Create refuses: the first instant of the first of them', async () => {
    const late = alarm('00000000-0000-4000-8000-000000000002', 'Late', { time_of_day: '17:45' });
    siblings.push(everyMinute, late);

    // Both meet it at 17:45 today; the lower id wins the tie, as it always has.
    expect(await findCollision('user', null, madeWithNow)).toEqual({
      alarmId: late.id,
      alarmName: 'Late',
      utc: '2026-12-22T22:45:00Z',
    });
  });

  it('finds nothing when there is nothing else in the group to meet', async () => {
    expect(await conflictsFor('user', null, madeWithNow)).toEqual([]);
    expect(await findCollision('user', null, madeWithNow)).toBeUndefined();
  });

  it('asks only about the group, and never about the alarm being edited', async () => {
    await conflictsFor('user', 'folder', madeWithNow, 'editing');
    expect(vi.mocked(query).mock.calls[0]![1]).toEqual(['folder', 'editing']);
    await conflictsFor('user', null, madeWithNow);
    expect(vi.mocked(query).mock.calls[1]![1]).toEqual(['user']);
  });
});
