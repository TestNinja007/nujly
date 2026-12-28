/**
 * Where the focus goes once an item is deleted: to the same button on the next
 * item, or with none after it, on the one before. A delete takes its own
 * buttons with it (decided 24 December 2026).
 *
 * `items` is the list as it stood when the dialog opened, which says where the
 * deleted one was. It can hold others that have gone since: one deleted just
 * before stays in it until it is read again. So this takes the nearest that is
 * left. `buttonOf` finds an item's button, or nothing once the item has gone
 * from the page, and `deleted` holds the ids of those deleted, because they
 * keep their buttons until the list is read again.
 */
export function nextOrPrevious<Button>(
  items: readonly { id: string }[],
  id: string,
  deleted: ReadonlySet<string>,
  buttonOf: (id: string) => Button | null,
): Button | undefined {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return undefined;
  const nearestFirst = [...items.slice(index + 1), ...items.slice(0, index).reverse()];
  for (const item of nearestFirst) {
    const button = deleted.has(item.id) ? null : buttonOf(item.id);
    if (button) return button;
  }
  return undefined;
}
