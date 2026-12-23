import { describe, expect, it } from 'vitest';
import { ringsInDay } from './dayRings';

const alarm = {
  timeOfDay: '09:00',
  endTimeOfDay: null,
  repeatEvery: null,
  repeatUnit: null,
  startsNow: false,
  endAfterOccurrences: null,
} as const;

describe('the rings in an alarm’s day', () => {
  it('is one for an alarm that does not repeat', () => {
    expect(ringsInDay(alarm)).toBe(1);
    expect(ringsInDay({ ...alarm, startsNow: true })).toBe(1);
  });

  it('counts both ends of the window', () => {
    // Every 20 minutes from 9 to 5: the 25 the front page says.
    expect(
      ringsInDay({ ...alarm, endTimeOfDay: '17:00', repeatEvery: 20, repeatUnit: 'minutes' }),
    ).toBe(25);
    expect(
      ringsInDay({ ...alarm, endTimeOfDay: '17:00', repeatEvery: 45, repeatUnit: 'minutes' }),
    ).toBe(11);
  });

  it('leaves out the silent start of an alarm made with Now', () => {
    expect(
      ringsInDay({
        ...alarm,
        endTimeOfDay: '17:00',
        repeatEvery: 20,
        repeatUnit: 'minutes',
        startsNow: true,
      }),
    ).toBe(24);
  });

  it('stops at its number of times', () => {
    expect(
      ringsInDay({
        ...alarm,
        timeOfDay: '13:10',
        endTimeOfDay: '17:00',
        repeatEvery: 45,
        repeatUnit: 'minutes',
        endAfterOccurrences: 3,
      }),
    ).toBe(3);
  });

  it('stops at the server’s ceiling', () => {
    expect(
      ringsInDay({
        ...alarm,
        timeOfDay: '00:00',
        endTimeOfDay: '23:59',
        repeatEvery: 1,
        repeatUnit: 'seconds',
      }),
    ).toBe(4000);
  });

  it('is one for a window that ends before it starts', () => {
    expect(
      ringsInDay({ ...alarm, endTimeOfDay: '08:00', repeatEvery: 1, repeatUnit: 'hours' }),
    ).toBe(1);
  });
});
