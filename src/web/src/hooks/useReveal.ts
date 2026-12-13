import { useCallback } from 'react';

/**
 * Shows each element marked `data-reveal` as it scrolls into view, so a long
 * page arrives a part at a time rather than all at once.
 *
 * Returns a ref callback for the page: `<main ref={useReveal()}>`. It sets up
 * when the page mounts and tidies up after itself when it unmounts.
 *
 * The hiding is switched on here, by `data-reveal-on` on the page, and never
 * by the stylesheet alone: if this never runs - no IntersectionObserver, or
 * someone who asked their system for less motion - nothing is ever hidden.
 * The marks are data attributes rather than classes because React leaves
 * attributes it was not given alone, and would rewrite a class on re-render.
 */
export function useReveal(): (page: HTMLElement | null) => (() => void) | undefined {
  return useCallback((page: HTMLElement | null) => {
    if (!page || typeof IntersectionObserver === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    page.dataset.revealOn = '';
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.revealed = '';
          // Once shown, it stays: scrolling back up is not a second entrance.
          observer.unobserve(entry.target);
        }
      },
      // Just before it is fully in view, so it is moving as the eye arrives.
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    for (const target of page.querySelectorAll('[data-reveal]')) observer.observe(target);

    return () => {
      observer.disconnect();
      delete page.dataset.revealOn;
    };
  }, []);
}
