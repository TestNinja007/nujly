import { afterEach, describe, expect, it } from 'vitest';
import { config } from '../config.js';
import { SEED_USERS } from '../seed/users.js';
import { BOOT_ELEMENT_ID, pageBoot, withBoot } from './webPage.js';

// The flags are read when the page is sent, so a test can set them.
const flags = config as { demoMode: boolean; registrationOpen: boolean };
const original = { demoMode: config.demoMode, registrationOpen: config.registrationOpen };

afterEach(() => {
  Object.assign(flags, original);
});

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <title>nudgely</title>
  </head>
  <body><div id="root"></div></body>
</html>`;

function bootIn(html: string): unknown {
  const match = new RegExp(
    `<script type="application/json" id="${BOOT_ELEMENT_ID}">(.*?)</script>`,
  ).exec(html);
  return match ? JSON.parse(match[1]!) : undefined;
}

describe('pageBoot', () => {
  it('says what the server says on /health', () => {
    Object.assign(flags, { demoMode: false, registrationOpen: true });
    expect(pageBoot()).toEqual({ demoMode: false, registrationOpen: true });
  });

  it('offers the ordinary demo account only on the public sandbox', () => {
    Object.assign(flags, { demoMode: true, registrationOpen: false });
    const userOne = SEED_USERS.find((user) => user.externalKey === 'user-one')!;

    expect(pageBoot()).toEqual({
      demoMode: true,
      registrationOpen: false,
      demoAccount: { email: userOne.email, password: userOne.password },
    });
    expect(pageBoot().demoAccount?.email).not.toBe('admin@example.com');
  });
});

describe('withBoot', () => {
  it('puts the boot data at the end of the head, once', () => {
    const html = withBoot(PAGE, { demoMode: true, registrationOpen: true });

    expect(bootIn(html)).toEqual({ demoMode: true, registrationOpen: true });
    expect(html.match(new RegExp(BOOT_ELEMENT_ID, 'g'))).toHaveLength(1);
    expect(html.indexOf(BOOT_ELEMENT_ID)).toBeLessThan(html.indexOf('</head>'));
    expect(html.indexOf('<title>')).toBeLessThan(html.indexOf(BOOT_ELEMENT_ID));
  });

  it('cannot be ended early by a value', () => {
    const html = withBoot(PAGE, {
      demoMode: true,
      registrationOpen: true,
      demoAccount: { email: '</script><script>alert(1)</script>', password: 'x' },
    });

    expect(html).not.toContain('</script><script>');
    expect(bootIn(html)).toMatchObject({
      demoAccount: { email: '</script><script>alert(1)</script>' },
    });
  });

  it('refuses a page with no head', () => {
    expect(() => withBoot('<p>nothing</p>', { demoMode: false, registrationOpen: false })).toThrow(
      /<\/head>/,
    );
  });
});
