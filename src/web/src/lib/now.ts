/**
 * Wall-clock readings in a time zone, for the wizard's "Now" and its default
 * start date.
 *
 * An alarm's time of day means a time in the alarm's own zone, so "now" is
 * read there too: at 14:35 in Toronto, Now for a London alarm is 19:35. A zone
 * Intl does not know - half-typed, say - falls back to the device's own, and
 * the server rejects the zone itself when the alarm is saved.
 *
 * `toISOString().slice(0, 10)` is the trap this replaces: it is the date in
 * UTC, which in Toronto is already tomorrow from 7 pm.
 */

type Parts = Record<'year' | 'month' | 'day' | 'hour' | 'minute', string>;

const OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  // Midnight is 00, never 24, which R-11 would reject.
  hourCycle: 'h23',
};

function partsAt(instant: Date, timeZone: string): Parts {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('en-CA', { ...OPTIONS, timeZone: timeZone || undefined });
  } catch {
    format = new Intl.DateTimeFormat('en-CA', OPTIONS);
  }
  const parts: Partial<Parts> = {};
  for (const part of format.formatToParts(instant)) {
    if (part.type in OPTIONS) parts[part.type as keyof Parts] = part.value;
  }
  return parts as Parts;
}

/** `HH:mm` at that instant, in that zone. */
export function timeOfDayAt(instant: Date, timeZone: string): string {
  const parts = partsAt(instant, timeZone);
  return `${parts.hour}:${parts.minute}`;
}

/** `YYYY-MM-DD` at that instant, in that zone. */
export function dateAt(instant: Date, timeZone: string): string {
  const parts = partsAt(instant, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** A reading of a wall clock, as numbers; `month` counts from 1. */
export interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** The wall clock at that instant, in that zone; this device's when none is given. */
export function wallClockAt(instant: Date, timeZone = ''): WallClock {
  const parts = partsAt(instant, timeZone);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}
