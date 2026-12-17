import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { LandingDemo } from '../components/LandingDemo';
import { Logo } from '../components/Logo';
import { useReveal } from '../hooks/useReveal';
import { useSceneSnap } from '../hooks/useSceneSnap';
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
const BOOKS_GROUP = [
  { name: 'Productivity book', detail: '10 minutes a day' },
  { name: 'Storybook', detail: '5 minutes a day' },
];

/** The groups fanned out behind Books: what "a group per habit" adds up to. */
const STACKED_GROUPS = [
  { name: 'Workout', side: 'left', alarm: 'Legs', detail: '30s on, 10s off, eight rounds' },
  { name: 'Wind-down', side: 'right', alarm: '4-7-8 breath', detail: '4 in, 7 hold, 8 out' },
];

const DIALS = [
  { dial: 'Starts', how: 'at a time, or now' },
  { dial: 'Repeats', how: 'every few seconds, minutes or hours' },
  { dial: 'Ends', how: 'at a time, on a date, or after so many rings' },
];

/*
 * Getting up every 30 minutes was the second example until 17 December 2026,
 * when it became the first screen's (LandingDemo). The study block took its
 * place, from docs/positioning.md, so the page still says each idea once.
 */
const INTERVAL_EXAMPLES = [
  {
    name: 'Rest your eyes',
    detail:
      'Every 20 minutes from 9 to 5, it says “Look away.” Twenty seconds at something twenty feet away: the 20-20-20 rule for tired eyes.',
  },
  {
    name: 'Study block',
    detail:
      'Every 25 minutes: “Close the book. What do you remember?” Twenty minutes reading, five recalling: recall beats rereading.',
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
  // answers 404 is worse than not offering one.
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get<{ registrationOpen: boolean }>('/health'),
  });
  const canRegister = health.data?.registrationOpen ?? false;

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
            The owner's own idea, in their words: nudgely helps turn a quick,
            inspired thought into something done, and keeps you focused while
            you do it. "Plan your day" said the opposite of Not a planner.
          */}
          <h1 className="landing-headline">Turn a thought into action, out loud.</h1>

          <p className="landing-subhead">
            Whatever just popped into your head: start it now.
          </p>

          <p className="landing-lead" data-testid="landing-lead">
            nudgely gives it a structure in seconds, then talks you through it,
            so you stay on it until it&rsquo;s done.
          </p>

          <div className="landing-cta">
            {canRegister ? (
              <Link
                className="button button-primary landing-button-join"
                to="/register"
                data-testid="landing-register-link"
              >
                Start your first routine
              </Link>
            ) : (
              <Link
                className="button button-primary landing-button-join"
                to="/login"
                data-testid="landing-login-link"
              >
                Sign in
              </Link>
            )}

            {canRegister ? (
              <p className="landing-cta-note" data-testid="landing-cta-note">
                …and we&rsquo;ll nudge you in the right direction.
              </p>
            ) : (
              <p className="landing-cta-note" data-testid="landing-registration-closed">
                Sign-ups are closed on this instance.
              </p>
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
              Layers: the Books group in front, two more behind it that fan out
              as it arrives. The two behind are decoration, so a screen reader
              hears only Books.
            */}
            <div className="landing-stack" data-reveal="3">
              {STACKED_GROUPS.map((group) => (
                <div
                  key={group.name}
                  className={`landing-folder landing-stack-card landing-stack-${group.side}`}
                  aria-hidden="true"
                >
                  <h4 className="landing-folder-name">{group.name}</h4>
                  <ul>
                    <li>
                      <span className="landing-preset-name">{group.alarm}</span>
                      <span className="landing-preset-detail">{group.detail}</span>
                    </li>
                  </ul>
                </div>
              ))}
              <div className="landing-folder landing-stack-card landing-stack-front">
                <h4 className="landing-folder-name">Books</h4>
                <ul>
                  {BOOKS_GROUP.map((alarm) => (
                    <li key={alarm.name}>
                      <span className="landing-preset-name">{alarm.name}</span>
                      <span className="landing-preset-detail">{alarm.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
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

        <p className="landing-prose" data-reveal="1">
          Alternating between unlike activities in a single day — a block of
          work, then a block of training, then back again. The switch is the
          part everyone is worst at. Easy to postpone, easier to forget
          entirely.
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
            {canRegister ? (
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
