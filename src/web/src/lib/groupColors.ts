/**
 * A group's colour, and the shades its cover is drawn in.
 *
 * A group keeps the colour a person picked, as #rrggbb: one of nine, or any
 * other from a hue slider (CLAUDE.md, "The dashboard: a cover for each
 * group"). A cover is not drawn in that colour itself. Its tint and its ink
 * take the colour's hue, and as much of its chroma as suits them, at fixed
 * lightnesses in OKLCH, where a lightness looks the same at every hue. So
 * the ink is over 6:1 on the tint whatever the colour, and no group's name
 * is hard to read.
 */

export interface GroupColor {
  /** What a screen reader says for the swatch. */
  name: string;
  hex: string;
}

/**
 * The nine, in the order new groups take them: the brand's indigo, then
 * sample E's amber, green, coral and slate, then sky, rose, teal and olive.
 * The server keeps the same list (src/api/src/domain/groupColors.ts).
 */
export const GROUP_COLORS: readonly GroupColor[] = [
  { name: 'Indigo', hex: '#4338ca' },
  { name: 'Amber', hex: '#b37903' },
  { name: 'Green', hex: '#29885e' },
  { name: 'Coral', hex: '#cd5537' },
  { name: 'Slate', hex: '#666680' },
  { name: 'Sky', hex: '#2580c1' },
  { name: 'Rose', hex: '#c24173' },
  { name: 'Teal', hex: '#1d878c' },
  { name: 'Olive', hex: '#718b3d' },
];

/** What a colour that cannot be read is drawn as. */
const FALLBACK = '#4338ca';

/** Lightness from 0 to 1, chroma from 0, hue in degrees. */
interface Lch {
  l: number;
  c: number;
  h: number;
}

type Rgb = [number, number, number];

const toLinear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const fromLinear = (value: number) =>
  value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;

/** Linear sRGB from OKLCH, by Björn Ottosson's OKLab. */
function linearFromLch({ l, c, h }: Lch): Rgb {
  const angle = (h * Math.PI) / 180;
  const a = c * Math.cos(angle);
  const b = c * Math.sin(angle);
  const lp = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mp = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const sp = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp,
    -1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp,
    -0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp,
  ];
}

function lchFromLinear([red, green, blue]: Rgb): Lch {
  const lp = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const mp = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const sp = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const l = 0.2104542553 * lp + 0.793617785 * mp - 0.0040720468 * sp;
  const a = 1.9779984951 * lp - 2.428592205 * mp + 0.4505937099 * sp;
  const b = 0.0259040371 * lp + 0.7827717662 * mp - 0.808675766 * sp;
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

const inGamut = (rgb: Rgb) => rgb.every((value) => value >= -1e-6 && value <= 1 + 1e-6);

/** The colour at this lightness and hue with as much of the chroma as sRGB can show. */
function fit(target: Lch): Rgb {
  const full = linearFromLch(target);
  if (inGamut(full)) return full;
  let low = 0;
  let high = target.c;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (inGamut(linearFromLch({ ...target, c: middle }))) low = middle;
    else high = middle;
  }
  return linearFromLch({ ...target, c: low });
}

function toHex(rgb: Rgb): string {
  return `#${rgb
    .map((value) =>
      Math.round(Math.min(1, Math.max(0, fromLinear(value))) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** A stored colour, read; anything but #rrggbb reads as the indigo. */
function readHex(hex: string): Rgb {
  const valid = /^#[0-9a-f]{6}$/i.test(hex) ? hex : FALLBACK;
  return [1, 3, 5].map((start) =>
    toLinear(Number.parseInt(valid.slice(start, start + 2), 16) / 255),
  ) as Rgb;
}

const lchOf = (hex: string) => lchFromLinear(readHex(hex));

/** The colour the hue slider stands for at a hue, in degrees. */
export function hueColor(hue: number): string {
  return toHex(fit({ l: 0.55, c: 0.15, h: ((hue % 360) + 360) % 360 }));
}

/** A colour's hue in whole degrees, to put the slider where a colour already is. */
export function hueOf(hex: string): number {
  return Math.round(lchOf(hex).h) % 360;
}

/** Where the slider's words sit on the circle, in OKLCH's degrees. */
const HUE_WORDS: readonly (readonly [number, string])[] = [
  [29, 'red'],
  [60, 'orange'],
  [100, 'yellow'],
  [142, 'green'],
  [195, 'teal'],
  [250, 'blue'],
  [295, 'purple'],
  [340, 'pink'],
];

/** A hue in a word, the nearest of eight, for what the slider says aloud. */
export function hueName(hue: number): string {
  let nearest = HUE_WORDS[0]!;
  let gap = 360;
  for (const entry of HUE_WORDS) {
    const apart = Math.abs(entry[0] - hue) % 360;
    const around = Math.min(apart, 360 - apart);
    if (around < gap) {
      gap = around;
      nearest = entry;
    }
  }
  return nearest[1];
}

/** The slider's track: its colour every 30 degrees, as a CSS gradient. */
export function hueTrack(): string {
  const stops = Array.from({ length: 13 }, (_, index) => hueColor(index * 30));
  return `linear-gradient(to right, ${stops.join(', ')})`;
}

/** The name of one of the nine, or undefined for a colour from the slider. */
export function colorName(hex: string): string | undefined {
  return GROUP_COLORS.find((color) => color.hex === hex.toLowerCase())?.name;
}

export interface CoverShades {
  /** What the cover is filled with. */
  tint: string;
  /** What the group's name is written in. */
  ink: string;
}

/**
 * The tint and the ink of a cover in this colour. The lightnesses are fixed
 * and only hue and chroma follow the colour, which is what keeps every
 * cover readable: 0.45 is about 6:1 against 0.955 at any hue.
 */
export function coverShades(hex: string): CoverShades {
  const { c, h } = lchOf(hex);
  return {
    tint: toHex(fit({ l: 0.955, c: Math.min(c * 0.22, 0.032), h })),
    ink: toHex(fit({ l: 0.45, c: Math.min(c, 0.2), h })),
  };
}
