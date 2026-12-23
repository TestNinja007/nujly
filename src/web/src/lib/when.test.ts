import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeRule, describeWindow } from '../api/types';
import {
  agoPhrase,
  clock,
  countdown,
  dateline,
  describeWeekdays,
  duration,
  instantParts,
  instantPhrase,
  ordinal,
  ringClock,
  ringParts,
  ringPhrase,
  setClockStyle,
  untilPhrase,
} from './when';

// A Toronto browser in American English unless a test says otherwise, so the
// results do not depend on the machine running them.
beforeEach(() => {
  setClockStyle({ locale: 'en-US', hourCycle: 'h12', timeZone: 'America/Toronto' });
});

/** Sunday 13 December 2026, 8 pm in Toronto. */
const EVENING = new Date('2026-12-14T01:00:00Z');

describe('clock', () => {
  it('writes a time of day on the browser clock, keeping the leading zero', () => {
    expect(clock('07:00')).toBe('07:00 AM');
    expect(clock('17:05')).toBe('05:05 PM');
    expect(clock('00:00')).toBe('12:00 AM');
  });

  it('follows a 24-hour browser', () => {
    setClockStyle({ locale: 'en-GB', hourCycle: 'h23', timeZone: 'Europe/London' });
    expect(clock('07:00')).toBe('07:00');
    expect(clock('17:05')).toBe('17:05');
  });

  it('writes Canadian English as Canadians do', () => {
    setClockStyle({ locale: 'en-CA', hourCycle: 'h12', timeZone: 'America/Toronto' });
    expect(clock('07:00')).toBe('07:00 a.m.');
  });

  it('keeps the TC3 text: 09:15 is still in the review step', () => {
    expect(clock('09:15')).toContain('09:15');
  });

  it('leaves anything that is not a time as it is', () => {
    expect(clock('')).toBe('');
    expect(clock('soon')).toBe('soon');
  });
});

describe('a ring', () => {
  it('reads as a day and a time on the alarm clock', () => {
    expect(ringParts('2026-12-14T07:00:00-05:00', { now: EVENING })).toEqual({
      day: 'Mon, Dec 14',
      time: '07:00 AM',
      zone: null,
    });
  });

  it('says today, tomorrow and yesterday when asked', () => {
    expect(ringPhrase('2026-12-13T21:30:00-05:00', undefined, EVENING)).toBe('today at 09:30 PM');
    expect(ringPhrase('2026-12-14T06:01:00-05:00', undefined, EVENING)).toBe(
      'tomorrow at 06:01 AM',
    );
    expect(ringPhrase('2026-12-12T06:01:00-05:00', undefined, EVENING)).toBe(
      'yesterday at 06:01 AM',
    );
    expect(ringPhrase('2026-12-21T06:01:00-05:00', undefined, EVENING)).toBe(
      'Mon, Dec 21 at 06:01 AM',
    );
  });

  it('gives the year only when it is not this one', () => {
    expect(ringParts('2027-01-04T09:15:00-05:00', { now: EVENING })?.day).toBe('Mon, Jan 4, 2027');
  });

  it('says whose clock it is when it is not this device', () => {
    expect(
      ringParts('2026-12-14T09:15:00+00:00', { timeZone: 'Europe/London', now: EVENING })?.zone,
    ).toBe('London time');
    expect(ringParts('2026-12-14T09:15:00+05:30', { now: EVENING })?.zone).toBe('UTC+5:30');
    expect(ringParts('2026-12-14T09:15:00Z', { now: EVENING })?.zone).toBe('UTC');
    expect(
      ringParts('2026-12-14T09:15:00-03:00', {
        timeZone: 'America/Argentina/Buenos_Aires',
        now: EVENING,
      })?.zone,
    ).toBe('Buenos Aires time');
  });

  it('says nothing about a zone whose clock agrees with this one', () => {
    expect(ringParts('2026-12-14T07:00:00-05:00', { timeZone: 'America/New_York' })?.zone).toBe(
      null,
    );
  });

  it('counts the day in the alarm zone, not on this device', () => {
    // 8 pm on the 13th in Toronto is already 1 am on the 14th in London.
    expect(ringPhrase('2026-12-14T09:15:00+00:00', 'Europe/London', EVENING)).toBe(
      'today at 09:15 AM (London time)',
    );
  });

  it('agrees with this device through the repeated hour (R-07)', () => {
    // The first 01:30 of 1 November 2026 in Toronto, at the earlier offset.
    expect(ringParts('2026-11-01T01:30:00-04:00', { timeZone: 'America/Toronto' })?.zone).toBe(
      null,
    );
  });

  it('gives a notification its time alone', () => {
    expect(ringClock('2026-12-14T07:00:00-05:00')).toBe('07:00 AM');
  });

  it('leaves a value it cannot read as it is', () => {
    expect(ringPhrase('not a time')).toBe('not a time');
  });
});

describe('an instant on this device', () => {
  it('is the time alone today, unless asked', () => {
    expect(instantPhrase('2026-12-14T00:14:00Z', { now: EVENING })).toBe('07:14 PM');
    expect(instantPhrase('2026-12-14T00:14:00Z', { now: EVENING, sayToday: true })).toBe(
      'today at 07:14 PM',
    );
  });

  it('says which day otherwise', () => {
    expect(instantPhrase('2026-12-14T06:00:00Z', { now: EVENING })).toBe('tomorrow at 01:00 AM');
  });
});

describe('repeats', () => {
  it('writes weekdays as people do, in week order', () => {
    expect(describeWeekdays(['FR', 'MO', 'WE'])).toBe('Mon, Wed, Fri');
    expect(describeWeekdays(['MO', 'TU', 'WE', 'TH', 'FR'])).toBe('Weekdays');
    expect(describeWeekdays(['SU', 'SA'])).toBe('Weekends');
    expect(describeWeekdays(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'])).toBe('Every day');
    expect(describeWeekdays(['TU'])).toBe('Every Tuesday');
  });

  it('writes every rule in words', () => {
    expect(describeRule({ type: 'weekly', byWeekday: ['MO', 'WE', 'FR'] })).toBe('Mon, Wed, Fri');
    expect(describeRule({ type: 'monthly_day', dayOfMonth: 22 })).toBe('Monthly on the 22nd');
    expect(describeRule({ type: 'monthly_nth', nth: 2, weekday: 'TU' })).toBe(
      'Monthly on the second Tuesday',
    );
    expect(describeRule({ type: 'monthly_nth', nth: -1, weekday: 'FR' })).toBe(
      'Monthly on the last Friday',
    );
    expect(describeRule({ type: 'interval', every: 1, unit: 'weeks' })).toBe('Every week');
    expect(describeRule({ type: 'interval', every: 3, unit: 'days' })).toBe('Every 3 days');
  });

  it('writes the window on the same clock', () => {
    expect(
      describeWindow({
        timeOfDay: '09:00',
        endTimeOfDay: '17:00',
        repeatEvery: 20,
        repeatUnit: 'minutes',
      }),
    ).toBe('every 20 minutes from 09:00 AM to 05:00 PM');
  });

  it('puts the right ending on a number', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '31st',
    ]);
  });
});

describe('the dashboard', () => {
  it('splits an instant into its day and time on this device', () => {
    expect(instantParts('2026-12-14T02:30:00Z', EVENING)).toEqual({ day: 'today', time: '09:30 PM' });
    expect(instantParts('2026-12-14T12:00:00Z', EVENING)).toEqual({
      day: 'tomorrow',
      time: '07:00 AM',
    });
    expect(instantParts('not a time', EVENING)).toBeUndefined();
  });

  it('dates the page on this device, in its English', () => {
    expect(dateline(EVENING)).toBe('Sunday, December 13 · 08:00 PM');
    setClockStyle({ locale: 'en-GB', hourCycle: 'h23', timeZone: 'Europe/London' });
    expect(dateline(EVENING)).toBe('Monday 14 December · 01:00');
  });

  it('says a length of time as people do', () => {
    expect(duration(19)).toBe('19 s');
    expect(duration(85)).toBe('1 min 25 s');
    expect(duration(320)).toBe('5 min 20 s');
    expect(duration(2700)).toBe('45 min');
    expect(duration(3900)).toBe('1 h 5 min');
    expect(duration(28_800)).toBe('8 h');
  });

  it('rounds what is still to come up to the minute', () => {
    expect(untilPhrase(40_000)).toBe('in 40 s');
    expect(untilPhrase(15 * 60_000 + 10_000)).toBe('in 16 min');
    expect(untilPhrase(16 * 60_000)).toBe('in 16 min');
    expect(untilPhrase(65 * 60_000)).toBe('in 1 h 5 min');
    expect(untilPhrase(-5_000)).toBe('in 0 s');
  });

  it('rounds what is past down, to the hour once it is an hour or more', () => {
    expect(agoPhrase(40_000)).toBe('just now');
    expect(agoPhrase(-5_000)).toBe('just now');
    expect(agoPhrase(15 * 60_000 + 50_000)).toBe('15 min ago');
    expect(agoPhrase(59 * 60_000 + 59_000)).toBe('59 min ago');
    expect(agoPhrase(2 * 3_600_000 + 13 * 60_000)).toBe('2 h ago');
  });

  it('counts down as a clock face does', () => {
    expect(countdown(31 * 60_000 + 5_000)).toBe('31:05');
    expect(countdown(4_200)).toBe('0:05');
    expect(countdown(3_725_000)).toBe('1:02:05');
  });
});

describe('the browser language', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  /** This module as it loads in a browser that names these languages. */
  async function loadedIn(languages: string[]) {
    vi.stubGlobal('navigator', { language: languages[0], languages });
    vi.resetModules();
    return import('./when');
  }

  // The date is this machine's, so 13 December in Toronto and 14 in UTC.
  it('still loads when the browser names a language Intl cannot read', async () => {
    // Chromium 131 on Linux with the C locale, as on GitHub's runners. Read as
    // the module loaded, it stopped the whole app from starting.
    const when = await loadedIn(['en-US@posix']);
    expect(when.dateline(EVENING)).toMatch(/^\w+day, December 1[34] · /);
  });

  it('takes the first English language Intl can read', async () => {
    const when = await loadedIn(['en-US@posix', 'fr-CA', 'en-GB']);
    expect(when.dateline(EVENING)).toMatch(/^\w+day 1[34] December · /);
  });
});
