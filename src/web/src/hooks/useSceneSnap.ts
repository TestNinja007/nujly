import { useCallback } from 'react';

/** The pinned header's height on a computer, fixed in styles.css. */
const HEADER = 80;

/** Where resting a scene at a time can apply at all; styles.css has the same. */
const QUERY = '(min-width: 900px) and (prefers-reduced-motion: no-preference)';

/**
 * A decision that keeps undoing itself is a loop, not a decision: this many
 * switches within a second, with the window the same size throughout, and the
 * page stops snapping until the window changes.
 */
const LOOP_SWITCHES = 6;
const LOOP_WINDOW_MS = 1000;

/**
 * Lets the landing page come to rest on one scene at a time - the rules under
 * [data-scene-snap] in styles.css - only while every scene fits on the screen
 * below the pinned header.
 *
 * A scene taller than the screen would be a trap: Firefox cannot scroll past
 * one while the page snaps, by arrow key, Page Down, Space or wheel (checked
 * on 14 December 2026). So in a short window, a narrow one, or with large
 * text, the page scrolls freely instead, its scenes as tall as their content.
 *
 * Whether things fit is judged only by what snapping does not change.
 * Snapping stretches every scene to the screen's height, and judging by the
 * stretched boxes let the decision undo itself. On the public site, whose
 * sandbox notice sits above the page and never shows locally, the first
 * screen came out taller than the screen, so snapping went off; then
 * everything fitted, so it went back on; every frame, about ninety times a
 * second, and the eye saw both layouts at once (17 December 2026).
 *
 * Returns a ref callback for the page, like useReveal, and tidies up after
 * itself, so no other page snaps.
 */
export function useSceneSnap(): (page: HTMLElement | null) => (() => void) | undefined {
  return useCallback((page: HTMLElement | null) => {
    if (!page || typeof ResizeObserver === 'undefined' || !window.matchMedia) return undefined;
    const root = document.documentElement;
    const query = window.matchMedia(QUERY);
    const hero = page.querySelector<HTMLElement>('.landing-hero');
    let switches: number[] = [];
    let held = false;
    let above = '';

    const update = () => {
      // Everything above the first scene: the banner and header, and the
      // sandbox notice where the server shows one. The first screen is that
      // and the hero, so styles.css sizes the hero from it.
      const top = hero ? hero.getBoundingClientRect().top + window.scrollY : 0;
      if (`${top}px` !== above) {
        above = `${top}px`;
        page.style.setProperty('--landing-above-hero', above);
      }

      const room = window.innerHeight - HEADER;
      const stops = [...page.querySelectorAll<HTMLElement>('.landing-stop')];
      // A scene is as tall as its content until snapping stretches it to the
      // room, so either way it is taller than the room only if its content
      // is. A pixel's grace: a scene that fills the screen exactly can
      // measure a fraction over it.
      const fits =
        !held &&
        query.matches &&
        stops.length > 0 &&
        stops.every((stop) => stop.getBoundingClientRect().height <= room + 1) &&
        (!hero || top + contentHeight(hero) <= window.innerHeight + 1);

      if (fits === root.hasAttribute('data-scene-snap')) return;
      const now = performance.now();
      switches = [...switches.filter((at) => now - at < LOOP_WINDOW_MS), now];
      held = switches.length >= LOOP_SWITCHES;
      if (fits && !held) root.dataset.sceneSnap = '';
      else delete root.dataset.sceneSnap;
    };

    // A new window size is a new question, so a loop held off is tried again.
    const restart = () => {
      held = false;
      switches = [];
      update();
    };

    // Content changes size as fonts arrive and sign-ups open or close, and
    // the sandbox notice arrives above the page after it does, growing the
    // body. The hero's parts are watched because snapping can hold the hero
    // itself at one height while they change.
    const parts: Element[] = [...page.querySelectorAll('.landing-stop'), document.body];
    if (hero) parts.push(hero, ...hero.children);
    const resized = new ResizeObserver(update);
    for (const part of parts) resized.observe(part);
    window.addEventListener('resize', restart);
    query.addEventListener('change', restart);
    update();

    return () => {
      resized.disconnect();
      window.removeEventListener('resize', restart);
      query.removeEventListener('change', restart);
      delete root.dataset.sceneSnap;
      page.style.removeProperty('--landing-above-hero');
    };
  }, []);
}

/**
 * How tall the hero's content is, whatever height snapping gives the hero:
 * from the top of its first part to the bottom of its last, and its padding.
 * Snapping stretches the hero and centres its parts in it, which moves them
 * without resizing them or the gaps between them.
 */
function contentHeight(hero: HTMLElement): number {
  const style = getComputedStyle(hero);
  const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const parts = Array.from(hero.children, (part) => part.getBoundingClientRect());
  if (parts.length === 0) return padding;
  const top = Math.min(...parts.map((part) => part.top));
  const bottom = Math.max(...parts.map((part) => part.bottom));
  return bottom - top + padding;
}
