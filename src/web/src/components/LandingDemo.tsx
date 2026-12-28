/**
 * The front page's first screen shows a routine being made, and the day it
 * then talks you through: front page 4 of the layout samples, "Made in
 * seconds", with the day ring from front page 5 as its third step. The
 * owner's choice, 17 December 2026.
 *
 * The routine is made with the wizard's own fields: its Basics step (group,
 * name, spoken message), then its Timing and Repetition steps, shown as one.
 * The ring is the day that follows, with noon at the top and midnight at the
 * bottom: the stretch from now until 18:00 lit, and a dot for each nudge.
 *
 * An illustration, not a form. Nothing in it can be typed into, so it is
 * drawn with plain elements rather than inputs, and hidden from screen
 * readers, which hear the caption's one sentence instead. Its one control is
 * Hear it, which speaks the routine's message in the browser's own voice, as
 * a nudge does: an outside review's suggestion, which the owner took on
 * 23 December 2026.
 *
 * The routine is the owner's pick of three with a study behind them, none
 * of them an example the page already uses: recalling what you have read
 * beats reading it again (Roediger and Karpicke, 2006). CLAUDE.md has the
 * two it replaced, and why.
 */
import { speak, speechSupported } from '../lib/speech';
import { SpeakerIcon } from './icons';

/** What Recall says, here and in Hear it. */
const MESSAGE = 'Close the book. What do you remember?';

/**
 * Hours since midnight. The demo pretends the routine is made at 10:30; the
 * fields say only Now, and the ring's dots follow from it.
 */
const NOW = 10.5;
const EVERY = 0.5;
const UNTIL = 18;

/**
 * When it speaks: every 30 minutes after now, up to and including 18:00,
 * because the engine's repeat window includes its end. Not at now itself: a
 * routine started Now counts the minute it was made as its first occurrence,
 * already past and never rung.
 */
const NUDGES = Array.from(
  { length: Math.floor((UNTIL - NOW) / EVERY) },
  (_, index) => NOW + EVERY * (index + 1),
);

const CENTRE = { x: 165, y: 150 };
const RADIUS = 110;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Degrees clockwise from three o'clock, as SVG measures: a whole turn is a day. */
function angleOf(hours: number): number {
  return 90 + hours * 15;
}

function pointAt(hours: number, radius: number): { x: number; y: number } {
  const radians = (angleOf(hours) * Math.PI) / 180;
  return {
    x: CENTRE.x + radius * Math.cos(radians),
    y: CENTRE.y + radius * Math.sin(radians),
  };
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/**
 * The day as a ring, in the routine's own words. Stroked circles rather than
 * arc paths, as in the old hero drawing: dasharray does the arithmetic, so
 * the lit stretch is one length rather than two sets of endpoints.
 *
 * The words are drawn inside the ring rather than laid over it, so they stay
 * centred in it and grow with it at any size. The box is cropped to the ring
 * and its two labels, "now" above it and "18:00" beside it, so it costs the
 * first screen no height it does not use.
 */
function DayRing() {
  const lit = (CIRCUMFERENCE * (UNTIL - NOW)) / 24;
  const tickFrom = pointAt(NOW, RADIUS + 15);
  const tickTo = pointAt(NOW, RADIUS + 27);
  const nowLabel = pointAt(NOW, RADIUS + 40);
  const untilLabel = pointAt(UNTIL, RADIUS + 34);
  const { x, y } = CENTRE;

  return (
    <svg className="landing-ring-art" viewBox="40 0 292 276" fill="none">
      <circle cx={x} cy={y} r={RADIUS} stroke="#e6e2f4" strokeWidth="18" />
      <circle
        cx={x}
        cy={y}
        r={RADIUS}
        stroke="#5a52d5"
        strokeWidth="18"
        strokeDasharray={`${lit} ${CIRCUMFERENCE - lit}`}
        transform={`rotate(${angleOf(NOW)} ${x} ${y})`}
      />
      {NUDGES.map((hours) => {
        const dot = pointAt(hours, RADIUS);
        return <circle key={hours} cx={dot.x} cy={dot.y} r="4" fill="#ffffff" />;
      })}
      <path
        d={`M${tickFrom.x} ${tickFrom.y}L${tickTo.x} ${tickTo.y}`}
        stroke="#e06a4e"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <text x={nowLabel.x} y={nowLabel.y + 4.5} fill="#c0472f" fontSize="13" fontWeight="700" textAnchor="middle">
        now
      </text>
      <text x={untilLabel.x} y={untilLabel.y + 4.5} fill="#45435c" fontSize="13" textAnchor="middle">
        18:00
      </text>

      {/*
        Three lines of message, so each stays inside the ring where it is
        drawn: the circle is narrower the further a line is from its middle.
      */}
      <text className="landing-ring-name" x={x} y={y - 58} fill="#3b32b5" fontSize="14" textAnchor="middle">
        RECALL
      </text>
      <text className="landing-ring-message" fill="#1b1a2e" fontSize="21" textAnchor="middle">
        <tspan x={x} y={y - 30}>
          &ldquo;Close the book.
        </tspan>
        <tspan x={x} y={y - 6}>
          What do you
        </tspan>
        <tspan x={x} y={y + 18}>
          remember?&rdquo;
        </tspan>
      </text>
      <text fill="#45435c" fontSize="15" textAnchor="middle">
        <tspan x={x} y={y + 42}>
          Every 30 minutes,
        </tspan>
        <tspan x={x} y={y + 60}>
          until 18:00
        </tspan>
      </text>
    </svg>
  );
}

/**
 * Speaks Recall's message as a nudge would, in the browser's own voice, so a
 * visitor can hear what nudgely sounds like before signing up. Where the
 * browser has no voice it is not offered. Pressed again, it starts over.
 */
function HearIt() {
  if (!speechSupported()) return null;

  return (
    <button
      type="button"
      className="landing-hear"
      onClick={() => speak(MESSAGE)}
      data-testid="landing-hear-button"
    >
      <SpeakerIcon size={15} />
      Hear it<span className="visually-hidden">: &ldquo;{MESSAGE}&rdquo;</span>
    </button>
  );
}

export function LandingDemo() {
  return (
    <figure className="landing-demo" data-testid="landing-demo">
      <figcaption className="visually-hidden">
        Made in seconds: Recall, in the Study group, starts now and says
        &ldquo;Close the book. What do you remember?&rdquo; every 30 minutes until
        18:00.
      </figcaption>

      {/*
        Hidden from screen readers part by part rather than as a whole, since
        a control may not sit inside something hidden: all of it but Hear it.
      */}
      <div className="landing-demo-mock">
        <p className="landing-demo-label" aria-hidden="true">
          Made in seconds
        </p>

        <div className="landing-demo-step landing-demo-basics" aria-hidden="true">
          <p className="landing-demo-step-title">
            <span className="landing-demo-number">1</span>
            Basics
          </p>
          <p className="landing-demo-summary">
            Recall, in Study. It says &ldquo;Close the book. What do you remember?&rdquo;
          </p>
          <div className="landing-demo-fields">
            <div>
              <span className="landing-demo-field-label">Group</span>
              <span className="landing-demo-input">
                Study
                <Chevron />
              </span>
            </div>
            <div>
              <span className="landing-demo-field-label">Name</span>
              <span className="landing-demo-input">Recall</span>
            </div>
            <div>
              <span className="landing-demo-field-label">
                Spoken message <span className="landing-demo-optional">(optional)</span>
              </span>
              <span className="landing-demo-input landing-demo-focused">
                {MESSAGE}
                <span className="landing-demo-caret" />
              </span>
            </div>
          </div>
        </div>

        <div className="landing-demo-step landing-demo-timing" aria-hidden="true">
          <p className="landing-demo-step-title">
            <span className="landing-demo-number">2</span>
            Timing and repetition
          </p>
          <p className="landing-demo-summary">Now, every 30 minutes, until 18:00.</p>
          <div className="landing-demo-fields">
            <div>
              <span className="landing-demo-field-label">Time of day</span>
              <span className="landing-demo-choice">
                <span className="landing-demo-chosen">Now</span>
                <span>Choose a time</span>
              </span>
            </div>
            <div>
              <span className="landing-demo-field-label">Every</span>
              <span className="landing-demo-pair">
                <span className="landing-demo-input">30</span>
                <span className="landing-demo-input">
                  minutes
                  <Chevron />
                </span>
              </span>
            </div>
            <div>
              <span className="landing-demo-field-label">Until</span>
              <span className="landing-demo-input">18:00</span>
            </div>
          </div>
        </div>

        <div className="landing-demo-step landing-demo-talk">
          <p className="landing-demo-step-title">
            <span className="landing-demo-number" aria-hidden="true">
              3
            </span>
            <span aria-hidden="true">Then it talks</span>
            <HearIt />
          </p>
          <p className="landing-demo-summary" aria-hidden="true">
            In 30 minutes: &ldquo;{MESSAGE}&rdquo;
          </p>
          <div className="landing-ring" aria-hidden="true">
            <DayRing />
          </div>
        </div>
      </div>
    </figure>
  );
}
