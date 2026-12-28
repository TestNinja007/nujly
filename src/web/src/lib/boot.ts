/**
 * What the server wrote into the page for its first frame (src/api/src/http/
 * webPage.ts): whether this is the public sandbox, and whether sign-ups are
 * open. /health says the same once it answers, and wins then; this is what
 * the page shows until it does, so nothing on it changes when the answer
 * comes. Vite's own server writes nothing, and then this is null.
 */
export interface Boot {
  demoMode?: boolean;
  registrationOpen?: boolean;
  /** The public sandbox's ordinary account, for the sign-in page to fill in. */
  demoAccount?: { email: string; password: string };
}

export const BOOT_ELEMENT_ID = 'nujly-boot';

let read: { boot: Boot | null } | undefined;

function isAccount(value: unknown): value is { email: string; password: string } {
  if (typeof value !== 'object' || value === null) return false;
  const { email, password } = value as Record<string, unknown>;
  return typeof email === 'string' && typeof password === 'string';
}

/** Reads a page's boot data, keeping only what has the right shape. */
export function parseBoot(text: string | null | undefined): Boot | null {
  if (!text) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;

  const { demoMode, registrationOpen, demoAccount } = value as Record<string, unknown>;
  return {
    ...(typeof demoMode === 'boolean' ? { demoMode } : {}),
    ...(typeof registrationOpen === 'boolean' ? { registrationOpen } : {}),
    ...(isAccount(demoAccount) ? { demoAccount } : {}),
  };
}

/** This page's boot data, read once. */
export function boot(): Boot | null {
  if (!read) {
    const element =
      typeof document === 'undefined' ? null : document.getElementById(BOOT_ELEMENT_ID);
    read = { boot: parseBoot(element?.textContent) };
  }
  return read.boot;
}
