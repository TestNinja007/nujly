import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clock } from '../clock.js';
import { query } from '../db/pool.js';
import type { ScheduleSpec } from '../recurrence/engine.js';
import {
  MAX_LISTED_COLLISIONS,
  conflictsFor,
  conflictsInFolder,
  findCollision,
} from './conflicts.js';
import type { AlarmRow } from './mappers.js';

vi.mock('../db/pool.js', () => ({ query: vi.fn() }));

/**
 * R-08 before Create, against the case it was decided from: the owner's "123",
 * every minute from 17:32 to 17:55, and a second alarm in no group, made with
 * Now at 17:35, every 10 minutes until 17:55. Now's 17:35 is silent, so the
 * two would share 17:45 and 17:55, every day.
 */

const NOW = new Date('2026-12-22T22:35:30.000Z'); // 17:35:30 in Toronto

type PlacedAlarm = AlarmRow & { folder_name: string | null };

function alarm(
  id: string,
  name: string,
  schedule: Partial<PlacedAlarm>,
): PlacedAlarm {
  return {
    id,
    folder_id: null,
    folder_name: null,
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

const siblings: PlacedAlarm[] = [];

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
    const [conflict, ...rest] = await conflictsFor('user', madeWithNow);
    expect(rest).toEqual([]);
    expect(conflict).toMatchObject({
      alarmId: everyMinute.id,
      alarmName: '123',
      folderId: null,
      folderName: null,
    });
    expect(conflict!.collisions.slice(0, 3)).toEqual([
      { utc: '2026-12-22T22:45:00Z', local: '2026-12-22T17:45:00-05:00' },
      { utc: '2026-12-22T22:55:00Z', local: '2026-12-22T17:55:00-05:00' },
      { utc: '2026-12-23T22:45:00Z', local: '2026-12-23T17:45:00-05:00' },
    ]);
  });

  it('counts every instant in the 90 days, and lists the first of them', async () => {
    siblings.push(everyMinute);
    const [conflict] = await conflictsFor('user', madeWithNow);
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

    const conflicts = await conflictsFor('user', madeWithNow);
    expect(conflicts.map((conflict) => [conflict.alarmName, conflict.collisions[0]!.utc])).toEqual([
      ['123', '2026-12-22T22:45:00Z'],
      ['Late', '2026-12-25T22:55:00Z'],
    ]);
  });

  it('is what Create refuses: the first instant of the first of them', async () => {
    const late = alarm('00000000-0000-4000-8000-000000000002', 'Late', { time_of_day: '17:45' });
    siblings.push(everyMinute, late);

    // Both meet it at 17:45 today; the lower id wins the tie, as it always has.
    expect(await findCollision('user', madeWithNow)).toEqual({
      alarmId: late.id,
      alarmName: 'Late',
      folderId: null,
      folderName: null,
      utc: '2026-12-22T22:45:00Z',
    });
  });

  it('finds nothing when there is no other alarm to meet', async () => {
    expect(await conflictsFor('user', madeWithNow)).toEqual([]);
    expect(await findCollision('user', madeWithNow)).toBeUndefined();
  });

  it('asks about every alarm the person has, and never the alarm being edited', async () => {
    await conflictsFor('user', madeWithNow, 'editing');
    const [sql, params] = vi.mocked(query).mock.calls[0]!;
    expect(params).toEqual(['user', 'editing']);
    expect(sql).toMatch(/WHERE a\.user_id = \$1 AND a\.enabled = true AND a\.id <> \$2$/);
    expect(sql).not.toMatch(/folder_id\s*(=|IS)/);
  });

  it('meets an alarm in another group, and says which group', async () => {
    siblings.push({ ...everyMinute, folder_id: 'work', folder_name: 'Work' });
    const [conflict] = await conflictsFor('user', madeWithNow);
    expect(conflict).toMatchObject({ alarmName: '123', folderId: 'work', folderName: 'Work' });
    expect(await findCollision('user', madeWithNow)).toMatchObject({
      folderId: 'work',
      folderName: 'Work',
    });
  });
});

describe('the overlaps a group has', () => {
  const inGroup = (id: string, name: string, time: string, folder = 'work') =>
    alarm(`00000000-0000-4000-8000-${id.padStart(12, '0')}`, name, {
      time_of_day: time,
      folder_id: folder,
      folder_name: folder === 'work' ? 'Work' : 'Home',
    });

  it('pairs its own alarms, and each of them with any other alarm the person has', async () => {
    const standup = inGroup('1', 'Standup', '09:00');
    const review = inGroup('2', 'Review', '09:00');
    const gym = inGroup('3', 'Gym', '09:00', 'home');
    const loose = alarm('00000000-0000-4000-8000-000000000004', 'Loose', { time_of_day: '09:00' });
    siblings.push(standup, review, gym, loose);

    const pairs = await conflictsInFolder('user', 'work');
    expect(
      pairs.map((pair) => [pair.alarmAName, pair.alarmBName, pair.alarmBFolderName]),
    ).toEqual([
      ['Standup', 'Review', 'Work'],
      ['Standup', 'Gym', 'Home'],
      ['Standup', 'Loose', null],
      ['Review', 'Gym', 'Home'],
      ['Review', 'Loose', null],
    ]);
    // Daily at 09:00 in Toronto: once a day, every day of the window.
    expect(pairs[0]).toMatchObject({ firstUtc: '2026-12-23T14:00:00Z', collisionCount: 90 });
  });

  it('leaves out a pair with neither alarm in the group', async () => {
    siblings.push(inGroup('3', 'Gym', '09:00', 'home'), inGroup('5', 'Swim', '09:00', 'home'));
    siblings.push(inGroup('1', 'Standup', '10:00'));
    expect(await conflictsInFolder('user', 'work')).toEqual([]);
  });
});
