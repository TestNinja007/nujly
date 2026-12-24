import { describe, expect, it } from 'vitest';
import { GROUP_COLORS, nextGroupColor } from './groupColors.js';

describe('GROUP_COLORS', () => {
  it('is nine colours, each once, as the database stores them', () => {
    // The same nine as the web app's list and migration 0016.
    expect(GROUP_COLORS).toEqual([
      '#4338ca',
      '#b37903',
      '#29885e',
      '#cd5537',
      '#666680',
      '#2580c1',
      '#c24173',
      '#1d878c',
      '#718b3d',
    ]);
    expect(new Set(GROUP_COLORS).size).toBe(9);
    for (const color of GROUP_COLORS) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('nextGroupColor', () => {
  it('gives a first group the indigo', () => {
    expect(nextGroupColor([])).toBe('#4338ca');
  });

  it('takes the first of the nine that no group has', () => {
    expect(nextGroupColor(['#4338ca'])).toBe('#b37903');
    expect(nextGroupColor(['#4338ca', '#29885e'])).toBe('#b37903');
    expect(nextGroupColor(['#b37903'])).toBe('#4338ca');
  });

  it('reads a colour in either case', () => {
    expect(nextGroupColor(['#4338CA'])).toBe('#b37903');
  });

  it('counts a colour from the slider against none of the nine', () => {
    expect(nextGroupColor(['#123456', '#abcdef'])).toBe('#4338ca');
  });

  it('once all nine are taken, gives the one the fewest groups have, earliest first', () => {
    expect(nextGroupColor([...GROUP_COLORS])).toBe('#4338ca');
    expect(nextGroupColor([...GROUP_COLORS, '#4338ca'])).toBe('#b37903');
    expect(nextGroupColor([...GROUP_COLORS, ...GROUP_COLORS.slice(0, 8)])).toBe('#718b3d');
  });
});
