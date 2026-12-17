import { useSyncExternalStore } from 'react';

export type PickKind = 'alarm' | 'sequence' | 'group';

/** Something chosen from the search, kept so it can be chosen again in a click. */
export interface Pick {
  kind: PickKind;
  id: string;
  name: string;
}

export const RECENT_LIMIT = 5;

/** The newest first, each thing once, and no more than the limit. */
export function withPick(list: readonly Pick[], pick: Pick): Pick[] {
  return [pick, ...list.filter((item) => item.kind !== pick.kind || item.id !== pick.id)].slice(
    0,
    RECENT_LIMIT,
  );
}

/** One list per account, so two people sharing a browser do not see each other's. */
const keyFor = (userId: string) => `nujly:recent-picks:${userId}`;

const KINDS: readonly string[] = ['alarm', 'sequence', 'group'];

function isPick(value: unknown): value is Pick {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.kind === 'string' &&
    KINDS.includes(item.kind) &&
    typeof item.id === 'string' &&
    typeof item.name === 'string'
  );
}

/** What is stored, or nothing: a value written by hand or by an older version is ignored. */
export function parsePicks(raw: string | null): Pick[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isPick).slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

function read(userId: string): string | null {
  try {
    return window.localStorage.getItem(keyFor(userId));
  } catch {
    // Private windows and blocked site data both throw rather than return null.
    return null;
  }
}

const listeners = new Set<() => void>();

export function rememberPick(userId: string, pick: Pick): void {
  try {
    const next = withPick(parsePicks(read(userId)), pick);
    window.localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    // Not being able to remember is survivable; the search still works.
  }
  for (const listener of listeners) listener();
}

/** Forgets one, when what it pointed at has gone. */
export function forgetPick(userId: string, pick: Pick): void {
  try {
    const next = parsePicks(read(userId)).filter(
      (item) => item.kind !== pick.kind || item.id !== pick.id,
    );
    window.localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    // As above.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab choosing something counts too.
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** The account's recent picks, newest first, kept in step with every tab. */
export function useRecentPicks(userId: string): Pick[] {
  // The stored text is the snapshot, because it compares by value; the list
  // is parsed from it, which would be a new array, and a new render, each time.
  const raw = useSyncExternalStore(
    subscribe,
    () => read(userId),
    () => null,
  );
  return parsePicks(raw);
}
