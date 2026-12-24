import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { needsSignIn } from './paths';

describe('needsSignIn', () => {
  it('is true for the signed-in app’s own addresses', () => {
    for (const path of [
      '/folders',
      '/folders/',
      '/folders/abc',
      '/folders/abc/alarms/new',
      '/alarms/abc/edit',
      '/sequences',
      '/settings',
      '/admin',
      '/Folders',
    ]) {
      expect(needsSignIn(path), path).toBe(true);
    }
  });

  it('is false for anything else', () => {
    for (const path of ['/', '/pricing', '/privacy', '/folder', '/foldersx', '/nonexistent-test']) {
      expect(needsSignIn(path), path).toBe(false);
    }
  });

  it('covers every page App.tsx shows to someone signed in', () => {
    // A page added there and missed here would say "not found" to someone
    // signed out, instead of asking them to sign in.
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
    const pages = [...app.matchAll(/<Route path="([^"]+)" element=\{<(?!Navigate)/g)].map(
      (match) => match[1]!,
    );

    expect(pages.length).toBeGreaterThan(5);
    for (const path of pages) expect(needsSignIn(path), path).toBe(true);
  });
});
