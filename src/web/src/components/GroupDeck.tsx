import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

export interface DeckGroup {
  name: string;
  alarms: { name: string; detail: string }[];
}

/** How long a card stays on top while the deck turns by itself. */
const TURN_MS = 5000;

/** How long a card takes to leave or come back: the stylesheet's landing-deck animations. */
const MOVE_MS = 500;

type Move = { from: number; dir: 1 | -1 };

/**
 * Where a card is. `top` is the one being read. Turning, it goes `out` to the
 * left and tucks in behind the deck, as the next one `rise`s from the back;
 * going back, the previous card `return`s from behind the deck over the one
 * on top, which `sink`s into it. The rest are `hidden`.
 */
type Place = 'top' | 'rise' | 'out' | 'return' | 'sink' | 'hidden';

function placeOf(index: number, active: number, move: Move | null): Place {
  if (index === active) return move ? (move.dir === 1 ? 'rise' : 'return') : 'top';
  if (move && index === move.from) return move.dir === 1 ? 'out' : 'sink';
  return 'hidden';
}

function lessMotionAsked(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Whether focus came from the keyboard, which `:focus-visible` tells apart from a click. */
function focusedByKeyboard(element: Element): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    // A browser too old to know the selector: assume the keyboard, which
    // only ever stops the deck.
    return true;
  }
}

/**
 * The Groups pillar's example as a deck of flash cards: one group on top, two
 * blank cards fanned out behind it, and the top card dealt away every five
 * seconds to show the next. Under it, an arrow either side of a dot for each
 * card, and a pause button.
 *
 * Anything that moves by itself for longer than five seconds must be possible
 * to stop (WCAG 2.2.2), so it follows the tabbed carousel of the WAI-ARIA
 * Authoring Practices:
 *
 * - The pause button stops the turning and starts it again.
 * - Using an arrow or a dot stops it too: whoever picked a card wants to read
 *   it.
 * - So does keyboard focus arriving in the deck, and a mouse resting on it,
 *   until the mouse leaves.
 * - It turns only while at least half of it is on screen.
 * - It never turns for someone whose system asks for less motion unless they
 *   press play, and then a card changes without the animation.
 *
 * The controls come first in the markup, so that a screen reader meets the
 * pause button before the card that turns, and the stylesheet shows them
 * under the cards. The dots are tabs and the cards their panels, so a screen
 * reader hears, say, "Kitchen, tab, 4 of 5"; Tab stops once on the dots, and
 * the arrow keys, Home and End move between them. Only the card on top is in
 * the accessibility tree, and a new one is read out only when the deck is not
 * turning by itself: a voice announcing a new card every five seconds would
 * talk over the rest of the page.
 *
 * Every card sits in the same grid cell, the hidden ones invisible but still
 * taking room, so the deck is as tall as its tallest card whichever is on top,
 * and nothing under it moves as it turns.
 */
export function GroupDeck({ groups, label }: { groups: DeckGroup[]; label: string }) {
  const count = groups.length;
  const id = useId();
  const deckRef = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [lessMotion] = useState(lessMotionAsked);
  const [active, setActive] = useState(0);
  const [move, setMove] = useState<Move | null>(null);
  const [playing, setPlaying] = useState(() => !lessMotionAsked());
  // Without an IntersectionObserver there is no telling, so it counts as on screen.
  const [onScreen, setOnScreen] = useState(() => typeof IntersectionObserver === 'undefined');
  const [hovered, setHovered] = useState(false);
  const running = playing && onScreen && !hovered;

  /** Put a card on top, moving forward through the deck or back. */
  const show = useCallback(
    (index: number, dir: 1 | -1) => {
      if (index === active) return;
      setMove(lessMotion ? null : { from: active, dir });
      setActive(index);
    },
    [active, lessMotion],
  );

  const turn = useCallback(
    (dir: 1 | -1) => show((active + dir + count) % count, dir),
    [active, count, show],
  );

  // A move lasts as long as its animation; then the card it left is hidden.
  useEffect(() => {
    if (!move) return undefined;
    const timer = window.setTimeout(() => setMove(null), MOVE_MS + 40);
    return () => window.clearTimeout(timer);
  }, [move]);

  useEffect(() => {
    const deck = deckRef.current;
    if (!deck || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setOnScreen(entry.intersectionRatio >= 0.5);
      },
      { threshold: [0, 0.5, 1] },
    );
    observer.observe(deck);
    return () => observer.disconnect();
  }, []);

  // `turn` changes with every card, so this starts again from zero each time
  // and is, in effect, five seconds a card. In a background tab it ticks on
  // without turning, and the deck carries on where it was when the tab returns.
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) turn(1);
    }, TURN_MS);
    return () => window.clearInterval(timer);
  }, [running, turn]);

  const choose = (dir: 1 | -1) => {
    setPlaying(false);
    turn(dir);
  };

  const pick = (index: number) => {
    setPlaying(false);
    show(index, index > active ? 1 : -1);
  };

  const arrowKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    choose(event.key === 'ArrowLeft' ? -1 : 1);
  };

  // The tabs' keys: each card is shown as its dot is reached, and focus
  // follows, so only the dot on top is ever a stop for Tab.
  const dotKeys = (event: KeyboardEvent<HTMLButtonElement>) => {
    const from = active;
    const to =
      event.key === 'ArrowRight' ? (from + 1) % count
      : event.key === 'ArrowLeft' ? (from - 1 + count) % count
      : event.key === 'Home' ? 0
      : event.key === 'End' ? count - 1
      : null;
    if (to === null) return;
    event.preventDefault();
    setPlaying(false);
    show(to, event.key === 'ArrowLeft' || event.key === 'Home' ? -1 : 1);
    dotRefs.current[to]?.focus();
  };

  // Arriving from outside, and from the keyboard. A click on the pause button
  // also focuses it, in most browsers, and must not count, or pressing pause
  // would stop the deck and then start it again.
  const focusArrives = (event: FocusEvent<HTMLDivElement>) => {
    const from = event.relatedTarget;
    if (from instanceof Node && event.currentTarget.contains(from)) return;
    if (focusedByKeyboard(event.target)) setPlaying(false);
  };

  const pointerRests = (event: PointerEvent<HTMLDivElement>, resting: boolean) => {
    if (event.pointerType === 'mouse') setHovered(resting);
  };

  return (
    <div
      ref={deckRef}
      className="landing-deck"
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      data-reveal="3"
      onFocus={focusArrives}
      onPointerEnter={(event) => pointerRests(event, true)}
      onPointerLeave={(event) => pointerRests(event, false)}
    >
      <div className="landing-deck-controls">
        <button
          type="button"
          className="landing-deck-button"
          aria-label="Previous group"
          onClick={() => choose(-1)}
          onKeyDown={arrowKeys}
        >
          <DeckIcon shape="previous" />
        </button>
        <div className="landing-deck-dots" role="tablist" aria-label="Choose a group to show">
          {groups.map((group, index) => (
            <button
              key={group.name}
              ref={(dot) => {
                dotRefs.current[index] = dot;
              }}
              type="button"
              role="tab"
              id={`${id}-dot-${index}`}
              className="landing-deck-dot"
              aria-label={group.name}
              aria-selected={index === active}
              aria-controls={`${id}-card-${index}`}
              tabIndex={index === active ? 0 : -1}
              onClick={() => pick(index)}
              onKeyDown={dotKeys}
            />
          ))}
        </div>
        <button
          type="button"
          className="landing-deck-button"
          aria-label="Next group"
          onClick={() => choose(1)}
          onKeyDown={arrowKeys}
        >
          <DeckIcon shape="next" />
        </button>
        <button
          type="button"
          className="landing-deck-button landing-deck-pause"
          aria-label={playing ? 'Pause the examples' : 'Play the examples'}
          onClick={() => setPlaying((was) => !was)}
          onKeyDown={arrowKeys}
        >
          <DeckIcon shape={playing ? 'pause' : 'play'} />
        </button>
      </div>

      <div className="landing-stack" aria-live={running ? 'off' : 'polite'}>
        <div className="landing-stack-card landing-stack-left" aria-hidden="true" />
        <div className="landing-stack-card landing-stack-right" aria-hidden="true" />
        {groups.map((group, index) => (
          <div
            key={group.name}
            id={`${id}-card-${index}`}
            className="landing-folder landing-deck-card"
            data-place={placeOf(index, active, move)}
            role="tabpanel"
            aria-labelledby={`${id}-dot-${index}`}
            aria-hidden={index === active ? undefined : true}
          >
            <h4 className="landing-folder-name">{group.name}</h4>
            <ul>
              {group.alarms.map((alarm) => (
                <li key={alarm.name}>
                  <span className="landing-preset-name">{alarm.name}</span>
                  <span className="landing-preset-detail">{alarm.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function DeckIcon({ shape }: { shape: 'previous' | 'next' | 'pause' | 'play' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      {shape === 'previous' || shape === 'next' ? (
        <path
          d={shape === 'previous' ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : shape === 'pause' ? (
        <>
          <rect x="6" y="5" width="4" height="14" rx="1.3" fill="currentColor" />
          <rect x="14" y="5" width="4" height="14" rx="1.3" fill="currentColor" />
        </>
      ) : (
        <path
          d="M8 5.7v12.6a1.2 1.2 0 0 0 1.8 1l10-6.3a1.2 1.2 0 0 0 0-2L9.8 4.7A1.2 1.2 0 0 0 8 5.7Z"
          fill="currentColor"
        />
      )}
    </svg>
  );
}
