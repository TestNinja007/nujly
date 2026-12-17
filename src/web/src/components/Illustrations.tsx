/**
 * Spot illustrations for the landing page.
 *
 * Inline SVG for the same reasons as the logo: nothing to host, no second
 * request, and the drawings take their colours from CSS custom properties, so
 * the page owns the palette instead of each drawing hard-coding one.
 *
 * Faceless on purpose. A cartoon face turns a tool into a mascot with a
 * personality to keep consistent, and a face drawn once at one angle is the
 * first thing that looks wrong when the page changes around it.
 *
 * All of them are aria-hidden. They repeat what the words beside them already
 * say, so announcing them would only add noise for a screen reader.
 */

/** Two unlike activities, and the swap between them. */
export function SwitchingArt() {
  return (
    <svg className="art art-spot" viewBox="0 0 120 100" fill="none" aria-hidden="true">
      <path d="M34 34q26-22 52 0" stroke="var(--art-ink)" strokeWidth="3.4" strokeLinecap="round" />
      <path
        d="M41 31 34 34l3 7M79 31l7 3-3 7"
        stroke="var(--art-ink)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <rect x="14" y="42" width="38" height="38" rx="12" fill="var(--art-fill)" />
      <path d="M25 61h16" stroke="var(--art-coral)" strokeWidth="4" strokeLinecap="round" />
      <rect x="20" y="55" width="6" height="12" rx="2" fill="var(--art-coral)" />
      <rect x="40" y="55" width="6" height="12" rx="2" fill="var(--art-coral)" />

      <rect x="68" y="42" width="38" height="38" rx="12" fill="var(--art-fill)" />
      <rect x="76" y="52" width="22" height="15" rx="3" fill="var(--art-ink)" />
      <rect x="72" y="69" width="30" height="4" rx="2" fill="var(--art-ink)" />
    </svg>
  );
}

/** A spoken nudge rather than a siren. */
export function SpeechArt() {
  return (
    <svg className="art art-spot" viewBox="0 0 120 100" fill="none" aria-hidden="true">
      <path
        d="M20 26h58a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H46l-16 13V70h-10a10 10 0 0 1-10-10V36a10 10 0 0 1 10-10z"
        fill="var(--art-fill)"
      />
      {/* Three bars of unequal length: no two repeats say the same thing,
          which is the point of the card beside this. */}
      <path
        d="M28 40h40M28 50h28M28 60h34"
        stroke="var(--art-coral)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M98 34a16 16 0 0 1 0 28M106 26a26 26 0 0 1 0 44"
        stroke="var(--art-coral-deep)"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The parts of a day that are not work. */
export function EverywhereArt() {
  return (
    <svg className="art art-spot" viewBox="0 0 120 100" fill="none" aria-hidden="true">
      <rect x="14" y="12" width="40" height="34" rx="11" fill="var(--art-fill)" />
      <path
        d="M26 32 36 23l10 9"
        stroke="var(--art-green)"
        strokeWidth="3.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M29 32v8h14v-8" stroke="var(--art-green)" strokeWidth="3.4" strokeLinejoin="round" />

      <rect x="66" y="12" width="40" height="34" rx="11" fill="var(--art-fill)" />
      <rect x="76" y="21" width="20" height="16" rx="3" stroke="var(--art-green)" strokeWidth="3.4" />
      <path d="M86 21v16" stroke="var(--art-green)" strokeWidth="3.4" />

      <rect x="14" y="54" width="40" height="34" rx="11" fill="var(--art-fill)" />
      <path
        d="M25 67q11 16 22 0"
        stroke="var(--art-green)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M23 67h26" stroke="var(--art-green)" strokeWidth="3.4" strokeLinecap="round" />

      <rect x="66" y="54" width="40" height="34" rx="11" fill="var(--art-fill)" />
      <rect x="76" y="63" width="15" height="17" rx="4" stroke="var(--art-green)" strokeWidth="3.4" />
      <path d="M92 68q6 3.5 0 7" stroke="var(--art-green)" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}
