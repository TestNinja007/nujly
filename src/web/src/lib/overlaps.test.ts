import { beforeEach, describe, expect, it } from 'vitest';
import type { Occurrence, ScheduleConflict } from '../api/types';
import {
  describeOverlap,
  namesPhrase,
  overlapsByRing,
  timesPhrase,
  whenPhrase,
} from './overlaps';
import { setClockStyle } from './when';

beforeEach(() => {
  setClockStyle({ locale: 'en-US', hourCycle: 'h12', timeZone: 'America/Toronto' });
});

/** 17:35:30 in Toronto, on the day the owner's "456" was refused. */
const NOW = new Date('2026-12-22T22:35:30Z');
const ZONE = { timeZone: 'America/Toronto', now: NOW };

/** A ring in Toronto in December, from its date and time there. */
const ring = (date: string, time: string): Occurrence => {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  const utc = new Date(`${date}T00:00:00Z`);
  utc.setUTCHours(hour + 5, minute);
  return { utc: utc.toISOString().replace('.000', ''), local: `${date}T${time}:00-05:00` };
};

const conflict = (
  collisions: Occurrence[],
  collisionCount = collisions.length,
): ScheduleConflict => ({
  alarmId: 'a-123',
  alarmName: '123',
  folderId: null,
  folderName: null,
  collisionCount,
  collisions,
});

describe('an overlap, in words', () => {
  it('names the times of day they meet at, and from when, as the owner’s 456 met 123', () => {
    const days = ['2026-12-22', '2026-12-23', '2026-12-24'];
    const listed = days.flatMap((date) => [ring(date, '17:45'), ring(date, '17:55')]);
    expect(describeOverlap(conflict(listed, 182), ZONE)).toEqual({
      alarmId: 'a-123',
      name: '123',
      folderName: null,
      times: ['05:45 PM', '05:55 PM'],
      more: false,
      day: 'today',
      oneDay: false,
      count: 182,
    });
  });

  it('keeps the group the other alarm is in, since R-08 covers every group', () => {
    const elsewhere = { ...conflict([ring('2026-12-23', '09:00')]), folderName: 'Work' };
    expect(describeOverlap(elsewhere, ZONE).folderName).toBe('Work');
  });

  it('says when they meet on one day alone, and which', () => {
    // Next year's, so it says which year.
    const once = describeOverlap(conflict([ring('2027-01-04', '07:00')]), ZONE);
    expect(once).toMatchObject({ times: ['07:00 AM'], day: 'on Mon, Jan 4, 2027', oneDay: true });
    const tomorrow = describeOverlap(
      conflict([ring('2026-12-23', '09:00'), ring('2026-12-23', '10:30')]),
      ZONE,
    );
    expect(tomorrow).toMatchObject({ day: 'tomorrow', oneDay: true, count: 2 });
  });

  it('is not one day when the count goes past what is listed', () => {
    const listed = [ring('2026-12-23', '09:00'), ring('2026-12-23', '10:30')];
    expect(describeOverlap(conflict(listed, 90), ZONE).oneDay).toBe(false);
  });

  it('puts the times in the order of the day, whichever day they first meet on', () => {
    const listed = [ring('2026-12-22', '18:00'), ring('2026-12-23', '09:00')];
    expect(describeOverlap(conflict(listed), ZONE).times).toEqual(['09:00 AM', '06:00 PM']);
  });

  it('names four times of day, and says there are more', () => {
    const listed = ['09:00', '09:01', '09:02', '09:03', '09:04'].map((time) =>
      ring('2026-12-23', time),
    );
    const overlap = describeOverlap(conflict(listed, 43_290), ZONE);
    expect(overlap.times).toEqual(['09:00 AM', '09:01 AM', '09:02 AM', '09:03 AM']);
    expect(overlap.more).toBe(true);
  });
});

describe('when they meet', () => {
  it('is the day alone for one day, and from when and how often for more', () => {
    const today = [ring('2026-12-22', '17:45'), ring('2026-12-22', '17:55')];
    expect(whenPhrase(describeOverlap(conflict(today), ZONE), 90)).toBe(' today');
    const later = describeOverlap(conflict([ring('2027-01-04', '07:00')], 13), ZONE);
    expect(whenPhrase(later, 90)).toBe(', from Mon, Jan 4, 2027: 13 times in the next 90 days');
  });
});

describe('how many times', () => {
  it('reads as a person would say it', () => {
    expect(timesPhrase(1)).toBe('once');
    expect(timesPhrase(2)).toBe('twice');
    expect(timesPhrase(182)).toBe('182 times');
    expect(timesPhrase(43_290)).toBe('43,290 times');
  });
});

describe('the rings it would share', () => {
  it('are found by their instant, with every alarm met there', () => {
    const shared = ring('2026-12-22', '17:45');
    const byRing = overlapsByRing([
      conflict([shared, ring('2026-12-22', '17:55')]),
      { ...conflict([shared]), alarmId: 'a-late', alarmName: 'Late' },
    ]);
    expect(byRing.get(shared.utc)).toEqual(['123', 'Late']);
    expect(byRing.get(ring('2026-12-22', '17:55').utc)).toEqual(['123']);
    expect(byRing.size).toBe(2);
  });

  it('name the alarms as a list in a sentence', () => {
    expect(namesPhrase(['123'])).toBe('123');
    expect(namesPhrase(['123', 'Late'])).toBe('123 and Late');
    expect(namesPhrase(['123', 'Late', 'Wake up'])).toBe('123, Late and Wake up');
  });
});
