/** More rings than this and the marks are a comb, too close to count. */
export const MAX_RING_MARKS = 24;

/**
 * An alarm's day as sample C draws it: a mark for each ring, evenly spaced,
 * since its rings are. Past two dozen, a fine comb across the width. Drawn
 * only: the words beside it say the same.
 */
export function RingMarks({ count, testId }: { count: number; testId?: string }) {
  if (count < 1) return null;
  const dense = count > MAX_RING_MARKS;
  return (
    <span
      className="ring-marks"
      aria-hidden="true"
      data-rings={count}
      data-dense={dense || undefined}
      data-testid={testId}
    >
      {dense
        ? null
        : Array.from({ length: count }, (_, index) => <span key={index} className="ring-mark" />)}
    </span>
  );
}
