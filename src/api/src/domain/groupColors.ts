/**
 * The nine colours a group takes without the hue slider, in the order new
 * groups take them: the brand's indigo, then sample E's amber, green, coral
 * and slate, then sky, rose, teal and olive.
 *
 * The web app keeps the same nine, with their names, in
 * src/web/src/lib/groupColors.ts, and migration 0016 gave them to the groups
 * that already existed. A group may also have any other colour, from the
 * slider; the browser draws every colour at lightnesses that keep its name
 * readable, so none is refused here for being too light or too dark.
 */
export const GROUP_COLORS = [
  '#4338ca',
  '#b37903',
  '#29885e',
  '#cd5537',
  '#666680',
  '#2580c1',
  '#c24173',
  '#1d878c',
  '#718b3d',
] as const;

/**
 * The colour a new group takes: the first of the nine that none of the
 * person's groups has. Once every one is taken, the one the fewest groups
 * have, the earliest of those in the list. A colour from the slider takes
 * none of the nine.
 */
export function nextGroupColor(inUse: readonly string[]): string {
  const counts = new Map<string, number>(GROUP_COLORS.map((color) => [color, 0]));
  for (const color of inUse) {
    const key = color.toLowerCase();
    const count = counts.get(key);
    if (count !== undefined) counts.set(key, count + 1);
  }

  let best: string = GROUP_COLORS[0];
  for (const color of GROUP_COLORS) {
    if ((counts.get(color) ?? 0) < (counts.get(best) ?? 0)) best = color;
  }
  return best;
}
