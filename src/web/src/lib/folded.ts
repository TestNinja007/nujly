import { useSyncExternalStore } from 'react';

/** The dashboard's two cards above the alarms, each of which folds to a bar. */
export type DashboardCard = 'running' | 'upNext';

export const DASHBOARD_CARDS: readonly DashboardCard[] = ['running', 'upNext'];

/** What folds: the two cards, and the groups, each folding to its heading. */
type Folds = 'cards' | 'groups';

/** One list per account, so two people sharing a browser each keep their own. */
const keyFor = (folds: Folds, userId: string) => `nujly:folded-${folds}:${userId}`;

/** What is stored, each once, or nothing folded: anything but a list of names is ignored. */
export function parseFolded(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((item): item is string => typeof item === 'string'))];
  } catch {
    return [];
  }
}

/** The cards in what is stored, in the dashboard's order; any other name is ignored. */
export function foldedCards(raw: string | null): DashboardCard[] {
  const folded = parseFolded(raw);
  return DASHBOARD_CARDS.filter((card) => folded.includes(card));
}

/** A choice the browser would not keep, held for as long as the page is open. */
const unsaved = new Map<string, string>();

function read(key: string): string | null {
  const kept = unsaved.get(key);
  if (kept !== undefined) return kept;
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Private windows and blocked site data both throw rather than return null.
    return null;
  }
}

const listeners = new Set<() => void>();

function setFolded(key: string, name: string, folded: boolean): void {
  const others = parseFolded(read(key)).filter((item) => item !== name);
  const next = JSON.stringify(folded ? [...others, name] : others);
  try {
    window.localStorage.setItem(key, next);
    unsaved.delete(key);
  } catch {
    // Folded until the page is left, then: better than an arrow that does nothing.
    unsaved.set(key, next);
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab counts too.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** The stored text, in step with every tab: it is the snapshot because it compares by value. */
function useStored(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
}

/** Folds a card to its bar, or opens it again, in this browser. */
export function setCardFolded(userId: string, card: DashboardCard, folded: boolean): void {
  setFolded(keyFor('cards', userId), card, folded);
}

/** Folds a group to its heading, or opens it again, in this browser. */
export function setGroupFolded(userId: string, groupId: string, folded: boolean): void {
  setFolded(keyFor('groups', userId), groupId, folded);
}

/** The cards this account has folded in this browser. */
export function useFoldedCards(userId: string): DashboardCard[] {
  return foldedCards(useStored(keyFor('cards', userId)));
}

/** The groups this account has folded in this browser, by id. */
export function useFoldedGroups(userId: string): ReadonlySet<string> {
  return new Set(parseFolded(useStored(keyFor('groups', userId))));
}
