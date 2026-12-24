import { describe, expect, it } from 'vitest';
import {
  GROUP_COLORS,
  colorName,
  coverShades,
  hueColor,
  hueName,
  hueOf,
  hueTrack,
} from './groupColors';

/** WCAG's contrast ratio between two #rrggbb colours. */
function contrast(first: string, second: string): number {
  const luminance = (hex: string) => {
    const [red, green, blue] = [1, 3, 5].map((start) => {
      const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

const HEX = /^#[0-9a-f]{6}$/;

describe('GROUP_COLORS', () => {
  it('is the server’s nine, in its order', () => {
    // The same nine as src/api/src/domain/groupColors.ts and migration 0016.
    expect(GROUP_COLORS.map((color) => color.hex)).toEqual([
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
    expect(new Set(GROUP_COLORS.map((color) => color.name)).size).toBe(9);
  });

  it('draws every swatch at 3:1 or more on white, as a control has to be', () => {
    for (const color of GROUP_COLORS) {
      expect(contrast(color.hex, '#ffffff'), color.name).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('coverShades', () => {
  it('writes each of the nine’s names at over 6:1 on its tint', () => {
    for (const color of GROUP_COLORS) {
      const { tint, ink } = coverShades(color.hex);
      expect(tint).toMatch(HEX);
      expect(ink).toMatch(HEX);
      expect(contrast(ink, tint), color.name).toBeGreaterThan(6);
    }
  });

  it('keeps every colour on the slider readable, and the muted counts too', () => {
    for (let hue = 0; hue < 360; hue += 1) {
      const { tint, ink } = coverShades(hueColor(hue));
      expect(contrast(ink, tint), `hue ${hue}`).toBeGreaterThan(6);
      expect(contrast('#45435c', tint), `hue ${hue}`).toBeGreaterThan(7);
    }
  });

  it('keeps even a colour too light or too dark to read on its own readable', () => {
    for (const hex of ['#ffff00', '#fefefe', '#000000', '#00ff00']) {
      const { tint, ink } = coverShades(hex);
      expect(contrast(ink, tint), hex).toBeGreaterThan(6);
    }
  });

  it('reads anything but #rrggbb as the indigo', () => {
    expect(coverShades('blue')).toEqual(coverShades('#4338ca'));
  });

  it('draws the indigo close to the brand', () => {
    expect(coverShades('#4338ca').ink).toBe('#423bc0');
  });
});

describe('hueColor and hueOf', () => {
  it('gives a colour for any hue, and finds the hue again', () => {
    for (let hue = 0; hue < 360; hue += 15) {
      const color = hueColor(hue);
      expect(color).toMatch(HEX);
      const found = hueOf(color);
      const apart = Math.min(Math.abs(found - hue), 360 - Math.abs(found - hue));
      expect(apart, `hue ${hue}`).toBeLessThanOrEqual(2);
    }
  });

  it('wraps a hue outside the circle', () => {
    expect(hueColor(360)).toBe(hueColor(0));
    expect(hueColor(-90)).toBe(hueColor(270));
  });
});

describe('hueName and hueTrack', () => {
  it('says a hue as the nearest of eight words, around the circle', () => {
    expect(hueName(hueOf('#2580c1'))).toBe('blue');
    expect(hueName(hueOf('#29885e'))).toBe('green');
    expect(hueName(355)).toBe('pink');
    expect(hueName(10)).toBe('red');
  });

  it('draws the track from red round to red again', () => {
    expect(hueTrack()).toMatch(/^linear-gradient\(to right, (#[0-9a-f]{6}, ){12}#[0-9a-f]{6}\)$/);
  });
});

describe('colorName', () => {
  it('names one of the nine in either case, and nothing else', () => {
    expect(colorName('#b37903')).toBe('Amber');
    expect(colorName('#B37903')).toBe('Amber');
    expect(colorName(hueColor(200))).toBeUndefined();
  });
});
