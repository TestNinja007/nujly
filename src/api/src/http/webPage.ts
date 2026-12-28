import { config } from '../config.js';
import { SEED_USERS } from '../seed/users.js';

/**
 * What the web app's first frame needs to know from the server, written into
 * its page. Until 23 December 2026 the page asked /health first, so the front
 * page said "Sign-ups are closed" and the sandbox notice was missing until the
 * answer came, and then everything moved. /health still says the same, and
 * the web app believes it over this once it answers (src/web/src/lib/boot.ts).
 */
export interface PageBoot {
  demoMode: boolean;
  registrationOpen: boolean;
  /**
   * The public sandbox's ordinary account, for the sign-in page to fill in.
   * Only in demo mode, and never the administrator, who can see every
   * account's address. The README publishes both.
   */
  demoAccount?: { email: string; password: string };
}

/** The element the web app reads it from. */
export const BOOT_ELEMENT_ID = 'nujly-boot';

const DEMO_ACCOUNT = SEED_USERS.find((user) => user.externalKey === 'user-one');

export function pageBoot(): PageBoot {
  return {
    demoMode: config.demoMode,
    registrationOpen: config.registrationOpen,
    ...(config.demoMode && DEMO_ACCOUNT
      ? { demoAccount: { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password } }
      : {}),
  };
}

/**
 * The page with the boot data at the end of its head, as JSON in a data block,
 * which no browser runs, so no script policy has to allow it. "<" is escaped,
 * so no value can end the block early.
 */
export function withBoot(html: string, boot: PageBoot): string {
  const json = JSON.stringify(boot).replace(/</g, '\\u003c');
  const block = `<script type="application/json" id="${BOOT_ELEMENT_ID}">${json}</script>`;
  const end = html.indexOf('</head>');
  if (end === -1) throw new Error('The web page has no </head> to put its boot data before.');
  return `${html.slice(0, end)}${block}\n  ${html.slice(end)}`;
}
