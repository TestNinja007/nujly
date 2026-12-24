import { describe, expect, it } from 'vitest';
import type { Alarm, AlarmRun, UpcomingOccurrence } from '../api/types';
import { coverTop, soonestRing } from './covers';

const NOW = new Date('2026-12-23T18:00:00Z');

const alarm = (id: string, folderId: string | null, enabled = true) =>
  ({ id, name: id, folderId, enabled }) as Alarm;

const ring = (alarmId: string, utc: string) => ({ alarmId, utc, local: utc }) as UpcomingOccurrence;

/** A run pressed at `startedAt`, ringing `ringCount` times a minute apart from the press. */
const run = (alarmId: string, startedAt: string, ringCount: number) =>
  ({
    id: `run-${alarmId}`,
    alarmId,
    startedAt,
    firstRingAt: startedAt,
    everySeconds: 60,
    ringCount,
    endsAt: new Date(Date.parse(startedAt) + (ringCount - 1) * 60_000).toISOString(),
  }) as AlarmRun;

const alarms = [
  alarm('Plank', 'workout'),
  alarm('Squats', 'workout'),
  alarm('Stretch', 'workout', false),
  alarm('Tea', null),
  alarm('Read', 'books'),
];

describe('coverTop', () => {
  it('shows nothing for a group with no alarms', () => {
    expect(coverTop('empty', alarms, [], [], NOW)).toEqual({ kind: 'empty' });
  });

  it('shows the group’s next ring in the coming day, not another group’s or one passed', () => {
    const upcoming = [
      ring('Squats', '2026-12-23T17:59:00Z'),
      ring('Tea', '2026-12-23T18:05:00Z'),
      ring('Read', '2026-12-23T18:10:00Z'),
      ring('Squats', '2026-12-23T18:20:00Z'),
      ring('Plank', '2026-12-23T18:30:00Z'),
    ];
    const top = coverTop('workout', alarms, upcoming, [], NOW);
    expect(top.kind).toBe('next');
    expect(top.kind === 'next' && [top.alarm.id, top.ring.utc]).toEqual([
      'Squats',
      '2026-12-23T18:20:00Z',
    ]);
  });

  it('shows an alarm that is playing before any ring to come', () => {
    const upcoming = [ring('Plank', '2026-12-23T18:01:00Z')];
    const top = coverTop('workout', alarms, upcoming, [run('Squats', '2026-12-23T17:58:00Z', 5)], NOW);
    expect(top.kind).toBe('playing');
    expect(top.kind === 'playing' && [top.alarm.id, top.progress.nextIndex]).toEqual(['Squats', 4]);
  });

  it('of two playing, shows the one that rings sooner', () => {
    // Plank's next ring is at 18:00:30, Squats' at 18:00:05.
    const runs = [run('Plank', '2026-12-23T17:57:30Z', 5), run('Squats', '2026-12-23T17:59:05Z', 5)];
    const top = coverTop('workout', alarms, [], runs, NOW);
    expect(top.kind === 'playing' && top.alarm.id).toBe('Squats');
  });

  it('ignores a run that has rung its last, and one of an alarm no longer in the group', () => {
    const runs = [run('Plank', '2026-12-23T17:00:00Z', 2), run('Read', '2026-12-23T17:59:00Z', 5)];
    expect(coverTop('workout', alarms, [], runs, NOW).kind).toBe('idle');
  });

  it('with nothing ahead, shows the first alarm that is on, or else the first of all', () => {
    const top = coverTop('workout', [alarm('Stretch', 'workout', false), ...alarms], [], [], NOW);
    expect(top.kind === 'idle' && top.alarm.id).toBe('Plank');
    const off = [alarm('Nap', 'rest', false), alarm('Yoga', 'rest', false)];
    const quiet = coverTop('rest', off, [], [], NOW);
    expect(quiet.kind === 'idle' && quiet.alarm.id).toBe('Nap');
  });
});

describe('soonestRing', () => {
  it('is the first ring still to come, whatever its group', () => {
    const upcoming = [ring('Squats', '2026-12-23T18:00:00Z'), ring('Tea', '2026-12-23T18:05:00Z')];
    expect(soonestRing(upcoming, NOW)?.alarmId).toBe('Tea');
    expect(soonestRing([], NOW)).toBeUndefined();
  });
});
