import { useCallback } from 'react';

/** The pinned header's height while the page snaps, fixed in styles.css. */
const HEADER = 80;

/** Where resting a scene at a time can apply at all; styles.css has the same. */
const QUERY = '(min-width: 900px) and (prefers-reduced-motion: no-preference)';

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
 * Returns a ref callback for the page, like useReveal, and tidies up after
 * itself, so no other page snaps.
 */
export function useSceneSnap(): (page: HTMLElement | null) => (() => void) | undefined {
  return useCallback((page: HTMLElement | null) => {
    if (!page || typeof ResizeObserver === 'undefined' || !window.matchMedia) return undefined;
    const root = document.documentElement;
    const query = window.matchMedia(QUERY);

    const update = () => {
      const room = window.innerHeight - HEADER;
      const stops = [...page.querySelectorAll<HTMLElement>('.landing-stop')];
      const hero = page.querySelector<HTMLElement>('.landing-hero');
      // A pixel's grace: a scene that fills the screen exactly can measure a
      // fraction over it.
      const fits =
        query.matches &&
        stops.length > 0 &&
        stops.every((stop) => stop.getBoundingClientRect().height <= room + 1) &&
        (!hero || hero.getBoundingClientRect().bottom + window.scrollY <= window.innerHeight + 1);
      if (fits) root.dataset.sceneSnap = '';
      else delete root.dataset.sceneSnap;
    };

    // Content changes size as fonts arrive and sign-ups open or close.
    const resized = new ResizeObserver(update);
    for (const part of page.querySelectorAll('.landing-stop, .landing-hero')) resized.observe(part);
    window.addEventListener('resize', update);
    query.addEventListener('change', update);
    update();

    return () => {
      resized.disconnect();
      window.removeEventListener('resize', update);
      query.removeEventListener('change', update);
      delete root.dataset.sceneSnap;
    };
  }, []);
}
