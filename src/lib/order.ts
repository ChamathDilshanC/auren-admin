/**
 * @file order.ts
 * @description Ordering helpers for looks and products (move up/down, swap positions).
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin
 */

/**
 * Moves one item to another index.
 * @param items - The list.
 * @param from - Current index.
 * @param to - Target index.
 * @returns A new list, or the same list when either index is out of range or equal.
 * @example
 * moveItem(["a", "b", "c"], 2, 0); // ["c", "a", "b"]
 */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items as T[];
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Renumbers a list in its current order (0, 1, 2, …) and reports only the items whose
 * `sort_order` changes, so a move needs the fewest PATCH requests and ties left by earlier
 * edits are resolved.
 * @param items - Items in the desired order.
 * @returns The `{ id, sort_order }` updates to send.
 * @example
 * positionChanges([{ id: "b", sort_order: 1 }, { id: "a", sort_order: 0 }]);
 * // [{ id: "b", sort_order: 0 }, { id: "a", sort_order: 1 }]
 */
export function positionChanges(
  items: readonly { id: string; sort_order: number }[],
): { id: string; sort_order: number }[] {
  return items.flatMap((item, index) => (item.sort_order === index ? [] : [{ id: item.id, sort_order: index }]));
}
