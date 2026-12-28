/**
 * The first part of every address the signed-in app has. Signed out, an
 * address under one of these asks for sign-in first, and any other is not
 * found (NotFoundPage). Until 23 December 2026 every unknown address sent a
 * visitor to sign in, as if the page existed. paths.test.ts checks App.tsx's
 * routes against this list.
 */
export const APP_SECTIONS = ['folders', 'alarms', 'sequences', 'settings', 'admin'] as const;

/** Whether an address is one of the signed-in app's, which need sign-in. */
export function needsSignIn(pathname: string): boolean {
  // React Router matches paths regardless of case, so this does too.
  const first = (pathname.split('/')[1] ?? '').toLowerCase();
  return (APP_SECTIONS as readonly string[]).includes(first);
}
