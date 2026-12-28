import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { GroupDeck, type DeckGroup } from '../components/GroupDeck';
import { LandingDemo } from '../components/LandingDemo';
import { Logo } from '../components/Logo';
import { useReveal } from '../hooks/useReveal';
import { useSceneSnap } from '../hooks/useSceneSnap';
import { useServerFlags } from '../hooks/useServerFlags';
import { EverywhereArt, SpeechArt, SwitchingArt } from '../components/Illustrations';

const REPO_URL = 'https://github.com/TestNinja007/nujly';

/*
 * Why nudgely: the two ideas everything else hangs off, in the owner's own
 * examples. Groups keep a habit's alarms together; intervals run them, and the
 * person decides how one starts, how often it repeats and when it stops.
 * docs/positioning.md says the same at length.
 *
 * Each idea is said here and only here. A time scale ("Thirty seconds. Or
 * ninety minutes.") and a library of groups ("Build it once. Keep it.") used
 * to follow further down; they were older versions of these two pillars,
 * with the same examples, and were cut on 14 December 2026. The page says
 * "group", as the app does; "folder" is only the code's word for it.
 */
/**
 * The Groups pillar's deck, a card a group, Books on top: what "a group per
 * habit" adds up to. Two alarms each, so every card says as much. Kitchen and
 * Road trip joined on 17 December 2026, the owner's picks, and each has a
 * source: turning a steak often cooks it faster and more evenly (Harold
 * McGee), and the UK's Highway Code recommends a break of at least 15 minutes
 * every two hours (rule 91). CLAUDE.md has the rest.
 */
const DECK_GROUPS: DeckGroup[] = [
  {
    name: 'Books',
    alarms: [
      { name: 'Productivity book', detail: '10 minutes a day' },
      { name: 'Storybook', detail: '5 minutes a day' },
    ],
  },
  {
    name: 'Workout',
    alarms: [
      { name: 'Legs', detail: '30s on, 10s off, eight rounds' },
      { name: 'Plank', detail: '45s hold, 15s rest, three rounds' },
    ],
  },
  {
    name: 'Wind-down',
    alarms: [
      { name: '4-7-8 breath', detail: '4 in, 7 hold, 8 out' },
      { name: 'Meditation', detail: '10 minutes, a cue every 2' },
    ],
  },
  {
    name: 'Kitchen',
    alarms: [
      { name: 'Risotto', detail: 'Stir every 90 seconds' },
      { name: 'Steak', detail: 'Flip every 45 seconds' },
    ],
  },
  {
    name: 'Road trip',
    alarms: [
      { name: 'Break', detail: '15 minutes, every 2 hours' },
      { name: 'Swap drivers', detail: 'Every 4 hours' },
    ],
  },
];

const DIALS = [
  { dial: 'Starts', how: 'at a time, or now' },
  { dial: 'Repeats', how: 'every few seconds, minutes or hours' },
  { dial: 'Ends', how: 'at a time, on a date, or after so many rings' },
];

const INTERVAL_EXAMPLES = [
  {
    name: 'Rest your eyes',
    detail:
      'Every 20 minutes from 9 to 5, it says “Look away.” Twenty seconds at something twenty feet away: the 20-20-20 rule for tired eyes.',
  },
  {
    name: 'Stretch your legs',
    detail: 'Every 30 minutes: “Stand up, and stretch your legs and calves.”',
  },
  {
    name: 'After lunch',
    detail:
      'Start it the moment you finish eating: “Ten sit-ups,” every 45 minutes, three times, then it stops. Or one 20-minute walk, to keep the sugar spike down.',
  },
];

/**
 * What a signed-out visitor lands on.
 *
 * Separate from the sign-in form rather than bolted on top of it: a form wants
 * to be the only thing on the screen, and a page explaining the product wants
 * room. Keeping them apart also means the sign-in page stays the small, fast
 * target that a returning user actually wants.
 */
export function LandingPage() {
  // The API refuses to register anyone when REGISTRATION_OPEN is off, so the
  // call to action has to ask first. Sending someone to a sign-up form that
  // answers 404 is worse than not offering one. The page knows from its first
  // frame (useServerFlags); until 23 December 2026 it said "Sign-ups are
  // closed" until /health answered. While nothing has said, under Vite's own
  // server, it offers neither.
  const { registrationOpen } = useServerFlags();
  const canRegister = registrationOpen === true;
  const known = registrationOpen !== undefined;

  /*
   * A scene at a time: on a computer the page rests on one scene at a time,
   * each filling the screen, while every scene fits (useSceneSnap), and a scene's
   * heading, words and cards rise into place as they scroll into view, a beat
   * apart (data-reveal="0" to "3"). See useReveal for when nothing is hidden.
   */
  const reveal = useReveal();
  const snap = useSceneSnap();
  const page = useCallback(
    (main: HTMLElement | null) => {
      const undoReveal = reveal(main);
      const undoSnap = snap(main);
      return () => {
        undoReveal?.();
        undoSnap?.();
      };
    },
    [reveal, snap],
  );

  return (
    <main className="landing" ref={page} data-testid="landing-page">
      <p className="landing-beta" data-testid="landing-beta">
        <span className="landing-beta-tag">Beta</span>
        {/* One piece, so the line's gap falls after the tag and not before the full stop. */}
        <span>
          nudgely is early and still changing. It is open source — the whole thing is{' '}
          <a href={REPO_URL} target="_blank" rel="noreferrer" data-testid="landing-repo-link">
            on GitHub
          </a>
          .
        </span>
      </p>

      <nav className="landing-nav" data-testid="landing-nav">
        <span className="auth-lockup">
          <Logo size={30} />
          <span className="landing-wordmark">nudgely</span>
        </span>
        {/*
          The way in stays one click away on every scene: the header is pinned,
          so its button is there when someone is convinced halfway down,
          without repeating a button at the end of every section.
        */}
        <span className="landing-nav-signin">
          <Link className="button landing-button-ghost" to="/login" data-testid="landing-nav-login-link">
            Sign in
          </Link>
          {canRegister ? (
            <Link
              className="button landing-button-start"
              to="/register"
              data-testid="landing-nav-register-link"
            >
              Get started
            </Link>
          ) : null}
        </span>
      </nav>

      {/*
        The first screen: the promise, the way in, and a routine being made
        under them (LandingDemo). It shows at once; only what is scrolled to
        rises into place.
      */}
      <section className="landing-hero panel panel-blue" data-testid="landing-hero">
        <div className="landing-copy">
          {/*
            The owner's pick on 17 December 2026, from an outside review: it
            says what nudgely is, where "Turn a thought into action, out loud."
            read as if you speak to the app, when it is the app that speaks.
          */}
          <h1 className="landing-headline">Gentle nudges that keep you moving.</h1>

          <p className="landing-subhead">
            Organize alarms into groups, repeat them on any schedule, and hear
            what to do next — not just a siren.
          </p>

          <div className="landing-cta">
            {!known ? null : canRegister ? (
              <>
                <Link
                  className="button button-primary landing-button-join"
                  to="/register"
                  data-testid="landing-register-link"
                >
                  Start your first routine
                </Link>
                <p className="landing-cta-note" data-testid="landing-cta-note">
                  …and we&rsquo;ll nudge you in the right direction.
                </p>
              </>
            ) : (
              <>
                <Link
                  className="button button-primary landing-button-join"
                  to="/login"
                  data-testid="landing-login-link"
                >
                  Sign in
                </Link>
                <p className="landing-cta-note" data-testid="landing-registration-closed">
                  Sign-ups are closed on this instance.
                </p>
              </>
            )}
          </div>
        </div>

        <LandingDemo />
      </section>

      {/*
        Why nudgely: one pillar a screen, straight after the hero. Each scene
        sets the words beside what they describe.
      */}
      <section className="landing-section landing-why" data-testid="landing-why">
        <div className="landing-scene landing-stop">
          <h2 className="landing-section-title" data-reveal="0">
            Why nudgely
          </h2>

          <p className="landing-prose" data-reveal="1">
            An ordinary alarm app gives each alarm one time and one sound. nudgely
            is built on two ideas it leaves out.
          </p>

          <article
            className="panel panel-blue landing-pillar"
            data-testid="landing-pillar-groups"
            data-reveal="2"
          >
            <div className="landing-pillar-words">
              <p className="landing-pillar-eyebrow">1 · Groups</p>
              <h3 className="landing-card-title">Alarms that belong together, live together</h3>
              <p className="landing-pillar-stat">
                <strong>Built once</strong>, kept for good
              </p>
              <p className="landing-pillar-text">
                Put the alarms for one habit in one group, and keep them for next
                time, instead of one long list you end up clearing out.
              </p>
              <p className="landing-pillar-text">
                Workouts, wind-downs, study blocks: switch a group&rsquo;s alarms on
                or off together.
              </p>
            </div>
            {/*
              A deck of flash cards: a group on top, two blank cards behind it
              that fan out as it arrives, and the top card dealt away every few
              seconds to show the next.
            */}
            <GroupDeck groups={DECK_GROUPS} label="Example groups" />
          </article>
        </div>

        <div className="landing-scene landing-stop">
          <article
            className="panel panel-peach landing-pillar"
            data-testid="landing-pillar-intervals"
            data-reveal="0"
          >
            <div className="landing-pillar-words">
              <p className="landing-pillar-eyebrow">2 · Intervals</p>
              <h3 className="landing-card-title">Pomodoro, shaped to you</h3>
              {/*
                25, not an estimate: 9:00 to 17:00 every 20 minutes, and the
                engine's window includes its end (at <= end in occurrencesFor).
              */}
              <p className="landing-pillar-stat">
                <strong>1 alarm</strong>, not 25
                <span>for a nudge every 20 minutes from 9 to 5</span>
              </p>
              <p className="landing-pillar-text">
                One alarm repeats and says what you need to hear. You decide how it
                starts, how often it repeats, and when it stops.
              </p>
              <ul className="landing-dials" aria-label="What you decide">
                {DIALS.map((item) => (
                  <li key={item.dial}>
                    <strong>{item.dial}</strong> {item.how}
                  </li>
                ))}
              </ul>
              <p className="landing-pillar-next">
                <span className="landing-beta-tag">Coming</span>
                Start one with your voice: say &ldquo;done eating&rdquo;, and it begins.
              </p>
            </div>
            <div className="landing-folder">
              <ul>
                {INTERVAL_EXAMPLES.map((example) => (
                  <li key={example.name}>
                    <span className="landing-preset-name">{example.name}</span>
                    <span className="landing-preset-detail">{example.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>

          <p className="landing-prose landing-prose-close" data-reveal="1">
            Groups keep your routines. Intervals run them.
          </p>
        </div>
      </section>

      <section className="landing-section landing-scene landing-stop" data-testid="landing-about">
        <h2 className="landing-section-title" data-reveal="0">
          It started with one stubborn problem
        </h2>

        {/* The owner's own story, chosen on 17 December 2026. */}
        <p className="landing-prose" data-reveal="1">
          You sit at your desk meaning to stand up every 50 minutes. You might
          catch the first one — then get pulled into what you&rsquo;re doing and
          forget completely until your workday ends 8 hours later.
        </p>

        <p className="landing-prose" data-reveal="2">
          Whether you get absorbed in one task or have a short attention span
          that jumps to the next thing, a single alarm is easy to dismiss and
          forget. nudgely keeps showing up on your schedule, gently speaking
          what&rsquo;s next so hours don&rsquo;t quietly vanish.
        </p>

        <div className="landing-cards">
          <article className="panel panel-blue landing-card" data-reveal="1">
            <SwitchingArt />
            <h3 className="landing-card-title">Built for switching</h3>
            <p>
              Work and exercise, study and rest, without either one quietly
              swallowing the whole day.
            </p>
          </article>

          <article className="panel panel-peach landing-card" data-reveal="2">
            <SpeechArt />
            <h3 className="landing-card-title">A nudge, not a siren</h3>
            <p>
              Give an alarm several spoken messages. Each repeat says something
              different, so your reminders stay useful instead of becoming
              background noise.
            </p>
          </article>

          <article className="panel panel-mint landing-card" data-reveal="3">
            <EverywhereArt />
            <h3 className="landing-card-title">Every part of the day</h3>
            <p>
              Home, study, meals, training, winding down. Anything worth doing
              on a schedule.
            </p>
          </article>
        </div>
      </section>

      <section className="landing-section landing-scene landing-stop" data-testid="landing-difference">
        <h2 className="landing-section-title" data-reveal="0">
          Not a planner
        </h2>

        <p className="landing-prose" data-reveal="1">
          Plenty of apps help you lay a day out in advance, and if that is how
          you work, they do it well. nudgely is for the moments you can&rsquo;t
          plan.
        </p>

        <div className="landing-contrast">
          <article className="panel panel-peach landing-contrast-card" data-reveal="1">
            <h3 className="landing-card-title">If you plan to the minute</h3>
            <p>
              Meditation at 14:00. Workout at 18:30. The day decided the night
              before, and followed.
            </p>
            <p className="landing-contrast-verdict">nudgely is not for you.</p>
          </article>

          <article className="panel panel-mint landing-contrast-card" data-reveal="2">
            <h3 className="landing-card-title">If you decide in the moment</h3>
            <p>
              &ldquo;I want to train today, at some point.&rdquo; Then a gap
              appears — and what you need is the structure ready to go, not a
              form to fill in first.
            </p>
            <p className="landing-contrast-verdict">This is the whole idea.</p>
          </article>
        </div>
      </section>

      {/*
        The story's end brings back its start: a thought, and the way in. On a
        computer the closing scene and the footer share the last screen.
      */}
      <div className="landing-finale landing-stop">
        <section className="landing-section landing-scene landing-closing" data-testid="landing-closing">
          <h2 className="landing-section-title" data-reveal="0">
            Prepare once. Start whenever.
          </h2>
          <p className="landing-prose" data-reveal="1">
            The next time something pops into your head, it can be running in
            seconds.
          </p>
          <div className="landing-cta" data-reveal="2">
            {!known ? null : canRegister ? (
              <Link
                className="button button-primary landing-button-join"
                to="/register"
                data-testid="landing-closing-register-link"
              >
                Start your first routine
              </Link>
            ) : (
              <Link
                className="button button-primary landing-button-join"
                to="/login"
                data-testid="landing-closing-login-link"
              >
                Sign in
              </Link>
            )}
          </div>
          {/*
            Where a nudge is heard, said plainly before anyone signs up: an
            outside review found the page never said (23 December 2026). The
            web app has no push, so it speaks only while its page runs.
          */}
          <p className="landing-where" data-reveal="3" data-testid="landing-where-note">
            nudgely speaks from its page in your browser, so keep it open: in a
            tab on a computer, or on screen on a phone.
          </p>
        </section>

        <footer className="landing-footer">
          <span className="auth-lockup">
            <Logo size={22} />
            <span className="landing-footer-wordmark">nudgely</span>
          </span>
          <p className="landing-footer-note">
            {canRegister ? (
              <>
                <Link to="/register" data-testid="landing-footer-register-link">
                  Create an account
                </Link>
                {' · '}
              </>
            ) : null}
            <Link to="/login" data-testid="landing-footer-login-link">
              Sign in
            </Link>
            {' · '}
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Source
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
