/**
 * The item that takes one's place in a list once it is deleted: the next, or
 * the one before when it was the last. A delete takes its own buttons with
 * it, so the focus goes to the same button on this one (decided 24 December
 * 2026).
 */
export function nextOrPrevious<T extends { id: string }>(
  items: readonly T[],
  id: string,
): T | undefined {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return undefined;
  return items[index + 1] ?? items[index - 1];
}
