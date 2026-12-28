# Working on this repository

The source of truth for decisions that are **not** derivable from the code.
Loaded automatically each session, version-controlled, and yours to edit.

**If a decision is made in conversation, it is written here immediately.**

The test effort has its own decisions — the two-stack split, TestQuality, and
what is out of scope — in `CLAUDE.md` of the
[nujly-test-framework](https://github.com/TestNinja007/nujly-test-framework)
repository, checked out alongside this one. Only the decisions that change how
*this* repository is worked on are repeated here; a second copy of the rest
would drift, which is DEF-15 one layer up.

---

## The product

### The name

*Decided 2 December 2026:* the product is called **nudgely**, spelled
n-u-d-g-e-l-y, and its address is **nudgely.ca**. It was nujly from
11 November, and Nudge before that. It is still written in lower case wherever
a person reads it.

**Only what a person sees changed.** The wordmark, page titles, emails,
notifications, the API document's title, the mobile app's name under its icon
and the test results site say nudgely. The names in the code keep nujly: the
repositories, npm packages, the databases and roles that Docker Compose and CI
create, the browser storage keys, the test framework's Prometheus and Grafana
identifiers, and the mobile app's ID, `com.nujly.app`. Nobody sees those, and
they were all renamed once already, on 17 November.

Two names on Render changed the same day. The production database was
replaced, because the old one had expired, and the new one is `nudgely-db`.
The owner renamed the service to `nudgely`; its address stays
`alarm-configurator.onrender.com`, because Render fixes that when a service
is created.

**The owner chose it knowing the name is shared.** Checked on 24 November 2026:

- nudgely.com has no site, but it has been registered since 2016 and was for
  sale at US$14,995. nudgely.net, .app, .io and .co are taken too.
- Three App Store apps carry the name with words after it: "Nudgely Live", an
  AI reading app; "Nudgely by Amat Solutions", gym reminders; and "Nudgely: w/
  voice reminders", the closest to this product. Google Play has the first
  two.
- At least five sites use it, among them nudgely.co (personal
  accountability), nudgelyapp.com (task reminders for teams) and
  trynudgely.com (family check-in calls).
- Nobody had registered it as a trademark when the registers were searched on
  11 November. The only filing was "MRS. NUDGELY", for AI chatbot software.

So the name can be used but probably not owned, and an earlier user could
object. The check of 11 November recorded only two of these products, and
missed the rest, including the voice-reminder app, out since August 2026.
Have a trademark agent assess the name before the app goes on the stores,
which is when a name becomes hard to change.

**nudgely.ca is registered** at Cloudflare, since 24 November 2026. It renews
every November, so auto-renew must stay on. A .ca domain needs a Canadian
presence. **nujly.com stays registered** until November 2027.

**The site has been served on nudgely.ca since 2 December 2026,** and on
`www.nudgely.ca`, which Render redirects to it. They are custom domains on the
Render service, and in Cloudflare both are CNAME records pointing at
`alarm-configurator.onrender.com`, **DNS only**, for the same reason as
nujly.com's: Render issues the certificate itself. Render's free plan includes
two custom domains and charges US$0.25 a month for each one beyond, so the
four, nujly.com's and nudgely.ca's, cost something until nujly.com comes off.

**The rest of the move is done in the dashboards, in this order:**

1. Deploy the rename, and set `MAIL_FROM` to `nudgely <no-reply@nujly.com>`.
   The address stays on nujly.com until Brevo has authenticated nudgely.ca.
2. Rebuild the mobile app, which calls `https://nudgely.ca/api/v1`.
3. Only then send nujly.com to nudgely.ca: a Cloudflare redirect rule with
   nujly.com's records proxied, and nujly.com taken off Render. Anything still
   calling the API at nujly.com stops working at that point, which is why the
   mobile app moves first.

**Before that, it was nujly.** The record of that name follows, because it
still explains most of the names in the code.

*Decided 11 November 2026:* the product is called **nujly**, spelled
n-u-j-l-y. It is an invented spelling of "nudge". It was Nudge.

*Decided 17 November 2026:* it is written in lower case, with a small n,
wherever a person reads it: the wordmark, page titles, emails,
notifications, and the start of a sentence. A trademark filing is the one
exception, because registers write marks in capitals.

**Nudgely came first, the same day, and was dropped.** It was taken in the
same space:

- Google Play has "Nudgely by Amat Solutions", a habit-reminder app.
- nudgely.co has been a site with a similar theme since 2024.

Real words fared no better. Spur, Waymark, OnCue, Beckon and a dozen more were
checked, and each had namesakes in or near the space. So an invented spelling
was chosen, one that could be owned.

**Checked on 11 November 2026, before committing to it:**

- No trademark contains "nujly", in the US (USPTO), Canada (CIPO) or WIPO's
  international database.
- No app on either store, and no website, is called nujly.
- **It sounds like Nudgely,** and trademark law judges names by sound as well
  as spelling. Two live products use Nudgely for what this one does:
  nudgely.co, an AI habit-accountability service that sends SMS nudges, and
  "Nudgely by Amat Solutions". Neither has registered the name. The only
  Nudgely trademark anywhere is "MRS. NUDGELY", a pending US filing for AI
  chatbot software.
- Using a name still gives its users some rights, so the risk is low but real,
  and it grows with the product. Before investing heavily in the brand, have a
  trademark agent assess it. Filing NUJLY in Canada is the way to hold the
  name.

**nujly.com is registered** at Cloudflare, since 11 November 2026, with the
transfer lock on. It renews every November, so auto-renew must stay on.

**The site has been served on it since 11 November 2026,** at `nujly.com` and
`www.nujly.com`. In Cloudflare, both are CNAME records pointing at
`alarm-configurator.onrender.com`. Both are set to **DNS only**, not proxied:
Render issues the certificates itself, and it cannot confirm a domain that
Cloudflare's proxy answers for. `alarm-configurator.onrender.com` keeps working
behind them.

It needed no code change. Nothing in the application hard-codes its own
address, because one origin serves both the API and the web app.

*Decided 17 November 2026:* everything else carries the name too. Until then
only what a person sees did, and repository, package and database names kept
the old one. The owner asked for one name throughout. Renamed that day:

- the repositories, now `TestNinja007/nujly` and
  `TestNinja007/nujly-test-framework`. GitHub redirects the old addresses,
  except the test results site, which moved to
  <https://testninja007.github.io/nujly-test-framework/>;
- the npm packages: `nujly`, `@nujly/api`, `@nujly/web` and `@nujly/speech`;
- the database and role that Docker Compose and CI create: `nujly` and
  `nujly_app`;
- the test framework's Prometheus job, Grafana dashboard and container names;
- the Render service, `nujly` (renamed `nudgely` on 2 December), and the
  source it builds from, `https://github.com/TestNinja007/nujly`. Both are set
  in Render's dashboard.

The folders in `E:\Project` become `nujly`, `nujly-test-framework` and
`nujly-mobile` when `E:\Project\rename-folders-to-nujly.ps1` runs. It has to
run with the Claude app closed, because Windows will not rename a folder a
program has open, and it repairs the worktrees' links after the move. Until
it has run, the folders keep their old names.

Some names stay, because changing them is not possible or costs more than it
gives:

- `alarm-configurator.onrender.com`. Render fixes the subdomain when a
  service is created, and people use nujly.com.
- The production database, `alarm1-configurator-db`. Render cannot rename a
  database, and this one expires around 1 December anyway: call the next one
  `nujly-db`. It became `nudgely-db` instead, on 2 December, after the
  product's second rename.
- The owner's local database, `alarm_configurator`. Renaming it needs the
  PostgreSQL superuser, and `.env` already points at it.
- Two keys in the browser's storage. The web app moves them to their new
  names the first time it loads, so nobody loses a setting
  (`useAlarmNotifications.ts`).

The common noun stays a common noun: "a nudge, not a siren" is the product's
voice, not its name.

### App first, and the browser for computers

*Decided 11 November 2026:* the mobile app is the main product. It lives in
`nujly-mobile`, which is checked out beside this repository and is local-only
for now. The browser app in this repository is secondary, because people
rarely go to a website.

*Decided 14 December 2026:* the browser is no longer interim. People want
nudgely on their computers as well, and someone at a computer nearly always
has a browser open, so the web app in this repository is the product for
computers, beside the mobile app on phones. A desktop version comes last,
later. People rarely go to a website, but they rarely close their browser.

For the web app, that means designing for a computer as much as for a phone,
and getting a nudge to someone who is working in another tab, or who has
closed nudgely's. The second it cannot do today: the app says notifications
appear "while this page is open", and it has no service worker, so no push
and no install. The UX review of 13 December 2026 was revised the same day
with what closing that gap takes.

*Decided later the same day:* making the web app installable waits until the
app has finished being developed. The review had put it next.

The app stores are for marketing, not revenue. Any money goes through a
third-party payment provider, not store billing. So the stores' rules on what
an app may say or link to about outside purchases apply to the mobile app, and
they vary by country.

### The two pillars

**What it is for, in the owner's words (13 December 2026):** nudgely helps turn
a quick, inspired thought into something done, and keeps you focused while you
do it. It is not a planner. The front page's headline said it as "Turn a
thought into action, out loud." until 17 December 2026; see "The headline:
gentle nudges".

*Stated by the owner on 13 December 2026, as the outline of how the app is
meant to work, not only of what the front page says:*

1. **Grouping:** the alarms for one habit live together and are kept.
2. **A Pomodoro you shape yourself:** one alarm repeats inside a window and
   speaks, and the person sets how it **starts** (at a time, or now), how it
   **repeats** and how it **ends**. The trigger matters: the after-lunch
   routine starts when the meal ends, which is what Now and a sequence's
   Start are for.

Planned, not built: starting one by voice ("done eating") through an AI
assistant, and a short animation on the front page. The examples and the
reasoning are in `docs/positioning.md`; the front page's **Why nudgely**
section says it to visitors.

### The front page: a scene at a time

*Decided 13 December 2026, after the owner pointed to cluely.com:* the front
page shows one idea a screen, and each part arrives as it is scrolled to. The
pattern is borrowed, not the look: nudgely keeps its own words, colours and
drawings.

- Every section is a scene, its heading and opening words centred, and the
  hero fills the first screen. How tall a scene is changed on 14 December;
  see below.
- Headings, words and cards rise into place as they scroll into view, a beat
  apart (`useReveal`, and `data-reveal="0"` to `"3"` in `LandingPage.tsx`).
  Nothing is hidden unless the script has run, and nothing moves for someone
  who asked their system for less motion.
- The Groups pillar shows a deck of groups, two blank cards fanned out behind
  the one on top as it arrives, which turns like flash cards; see "The Groups
  pillar: a deck of flash cards".
- The header is pinned, and one row on a phone.

The in-app preview browser draws no frames while its pane is not on screen,
so nothing reveals there. This was checked in headless Chromium, through the
test framework's Playwright, scrolling scene by scene.

*Decided 13 December 2026, after a third-party UX review the owner passed on:*

- **The way in is always on screen.** The pinned header carries **Get started**
  (when sign-ups are open) beside **Sign in**, so someone convinced halfway down
  can act without scrolling back. No button is repeated at the end of each
  section; the header already is there.
- **Calmer labels.** The hero's "Join Us Today!!" became **Start your first
  routine**, and "Sign in!" lost its exclamation mark.
- **One bold line a pillar:** **Built once**, kept for good, and **1 alarm**,
  not 25. The 25 is exact: every 20 minutes from 9 to 5, and the repeat window
  includes its end.
- **Less to read.** The four densest paragraphs were cut down, keeping the
  owner's voice.

Not taken: tabs or accordions, which would undo the one-idea-a-screen layout
chosen the same day. Set aside by the owner: the review's objection to the
public-sandbox banner, which it made without knowing the site is a public
demo. Still wanted then: a short demo or animation after the hero showing a
routine being made, which the owner had already planned. The demo became
the first screen on 17 December 2026; see "The first screen: made in
seconds" below. The animation is still to come.

*Decided the same day, after a second review:*

- **The headline is "Turn a thought into action, out loud."**, the owner's
  pick of four, under it "Whatever just popped into your head: start it now."
  "Plan your day out loud." had been a placeholder, and it said the opposite
  of Not a planner. Replaced on 17 December 2026; see "The headline: gentle
  nudges".
- **The page says "group", never "folder",** as the app does. "Folder" is
  only the code's word for it (the API's `/folders`, `folderId`).
- **The order stays: the pillars come straight after the hero.** The reviewer
  suggested moving them after the problem and Not a planner; the owner kept
  them first.
- The time-scale examples name their activity and say their timing outright;
  "A nudge, not a siren" and Not a planner's opening were reworded, the latter
  less dismissive of planners; and a closing scene, "Prepare once. Start
  whenever.", ends the page with the way in.

*Decided 14 December 2026, after the owner saw the next scene show while
reading one, wide gaps between scenes, and the page repeat itself:*

- **On a computer the page rests on one scene at a time.** It snaps: each
  scene fills the screen below the header, one scroll moves to the next, and
  the next never shows until then. Forcing every scene to a screen's height
  without snapping had left 300 to 565 px of empty space between two scenes
  on a 1538 by 1127 screen, with the next heading floating in it. cluely.com,
  measured the same day, does not snap: its sections are as tall as their
  content, about 96 px apart.
- **It snaps only while every scene fits on the screen** (`useSceneSnap`).
  Firefox cannot scroll past a scene taller than the screen once the page
  snaps, by arrow, Page Down, Space or wheel. So a short window, a narrow one
  or large text scrolls freely, as do phones and anyone who asked for less
  motion, with scenes as tall as their content and 96 px apart. On the
  1280 by 720 test screen one scene is 9 px too tall, so it scrolls freely.
- **Each pillar has a screen of its own,** Groups then Intervals, still
  straight after the hero, with the words beside the groups or examples they
  describe. Side by side, the two did not fit on a laptop's screen.
- **Each idea is said once.** The time scale ("Thirty seconds. Or ninety
  minutes.") and the library of groups ("Build it once. Keep it.") were cut:
  they predated the pillars and said the same again, down to the examples.
  The same 30-on, 10-off workout appeared three times and stretching three
  times; 4-7-8 breathing and the lunch walk twice each. Not a planner's last
  line went too, which repeated its own opening, and "pops into your head"
  from the closing scene right after it. The Why intro no longer says "one
  long list", which the Groups pillar says.

Checked in headless Chromium, Firefox and WebKit through the framework's
Playwright, at four screen sizes, with the arrow keys; and in Chromium with a
mouse wheel, one notch a scene, through `chrome.gpuBenchmarking.smoothScrollBy`
with `--enable-gpu-benchmarking`. Playwright's `mouse.wheel` and the DevTools
wheel send trackpad-style deltas, so they cannot test a wheel: a trackpad
scroll that travels less than half a screen springs back to its scene.

**Those checks missed the sandbox notice, and the public site flickered.**
Found on 17 December 2026 from the owner's photo of nudgely.ca. On any
screen about 1000 px tall or more, the front page switched snapping on and
off every frame, about ninety times a second, so the eye saw two layouts at
once, the first scene in two places. A screenshot takes one frame, so it
never showed. The snap check judged scenes by boxes that snapping itself
stretches, and the stylesheet assumed 140 px above the first scene; the
public site's sandbox notice (`DEMO_MODE`), which a local run never shows,
adds 42 to 63 px. Snapping on, the first scene overflowed, so snapping went
off; then everything fitted, so it went back on. It also hid the notice:
the page rested on the Beta line, below it.

Since then `useSceneSnap` measures what is above the first scene and judges
only by what snapping does not change; the page rests at its very top, so
the notice shows; and a decision that undoes itself six times in a second
turns snapping off until the window changes size. **Check the front page
with the sandbox notice showing:** in Playwright, answer `/api/v1/health`
with `demoMode: true`, and rewrite the `nujly-boot` block in the page to say
the same. Since 23 December 2026 the block is what shows the notice from the
first frame; `/health` alone shows it only once it answers.

### The first screen: made in seconds

*Decided 17 December 2026, the owner's pick from the layout samples canvas,
because traffic is expected soon:* the front page's first screen is front
page 4, "Made in seconds", with the day ring from front page 5 fitted in.
Below it the page is as it was, which sample 4 kept. No app layout (A to E)
has been chosen.

- **The promise, then a routine being made.** The headline, the line under
  it and the way in sit centred over a routine built with the wizard's own
  fields: 1, Basics (Study, Recall, "Close the book. What do you
  remember?"), and 2, Timing and Repetition (Now, every 30 minutes, until
  18:00).
- **3, Then it talks, is the day ring.** The owner liked it because it shows
  a timeline of the day. The whole ring is a day, noon at the top; the
  stretch from now until 18:00 is lit, with a dot for each of the fifteen
  nudges, and the message in the middle. The demo pretends it is 10:30, and
  the dots follow from that.
- **Its example is new to the page, and has a study behind it.** The owner
  asked for both the same day, and picked Recall from three offered:
  testing yourself on what you have read beats reading it again (Roediger
  and Karpicke, 2006: a week later, 61% recalled against 40%). It is also
  the page's one example about focus rather than the body. The other two
  were a chest opener every 30 minutes, the owner's own idea, where the
  studies back short breaks at a computer but not the move itself; and a
  fast minute on the stairs every 2 hours, from an observational study
  (Stamatakis and others, 2022).
- **It replaced two.** Hydration, "Drink some water." every 90 minutes, has
  nothing behind it: thirst guides a healthy adult (Institute of Medicine,
  2004), and eight glasses a day has no study (Valtin, 2002). A desk break,
  "Stand up and walk." every 30 minutes, had studies, but the Intervals
  pillar's "Stretch your legs" already said it. Moving that example up and
  rewriting the pillar was done without asking, and undone the same day.
  **Ask the owner before reusing an example the page already has, or
  changing another part of the page to make room for one.**
- **Step 3 is white like the other two, and only its title is coloured.**
  The ring first came on sample 5's night-blue card; the owner chose the
  same day to have it match steps 1 and 2, with "Then it talks" in the
  accent indigo as its only emphasis.
- **An illustration, not a form.** It is drawn with plain elements, hidden
  from screen readers, which hear one sentence in its caption instead
  (`LandingDemo.tsx`).
- **It shows at once.** Nothing on the first screen fades in; only what is
  scrolled to rises into place.
- **It fits a laptop.** Its type and spacing grow with the screen's height,
  so on a 1536 by 864 screen it fits under the sandbox notice and the page
  still snaps. Shorter screens, such as 1440 by 790, scroll freely, as the
  snapping rule above says they must.
- A phone gets each step as a line, with the ring under them, as sample 4's
  phone drew it; a tablet sets the ring beside its words.

### The Groups pillar: a deck of flash cards

*Decided 17 December 2026, at the owner's request:* the Groups pillar's
example is a deck of five groups that turns like flash cards. Until then it
was Books in front of two cards that never changed.

- **Five groups, two alarms each,** so every card says as much: Books,
  Workout, Wind-down, Kitchen and Road trip. The owner chose Kitchen and Road
  trip from seven groups offered, none of them on the page before, and agreed
  to a second alarm for Workout (Plank) and Wind-down (Meditation). All but
  Road trip come from `docs/positioning.md`.
- **The new groups have a source each.** Turning a steak often cooks it
  about a third faster and more evenly (Harold McGee, *On Food and Cooking*,
  2004). A break of at least 15 minutes every two hours is what the UK's
  Highway Code recommends (rule 91), and road-safety agencies in Australia
  and New Zealand say two hours too; no Canadian source was found. Stirring
  risotto every 90 seconds and swapping drivers every four hours are
  examples, not findings.
- **It turns by itself every 5 seconds, while at least half of it is on
  screen.** The top card slides out, tucks in behind the deck and the next
  straightens up from it, never see-through. A pause button stops it and
  starts it again. Using an arrow or a dot stops it, and so does keyboard
  focus arriving in the deck, which is the WAI-ARIA Authoring Practices'
  carousel. A mouse resting on it holds it until the mouse leaves. Anything
  that moves by itself for more than five seconds must be possible to pause
  (WCAG 2.2.2).
- *Decided the same day, at the owner's request:* **a dot for each card**
  sits between the two arrows, the one on top stretched into a bar, and
  picking a dot shows that card. The pause button stayed, apart at the
  right, because the guidance above asks for it and a screen-reader user has
  no other way to stop the deck. The cards' numbers, 1 / 5 to 5 / 5, went:
  the dots say it.
- **It stays still for anyone whose system asks for less motion,** unless
  they press play, and then a card changes without the animation.
- **A screen reader hears only the card on top,** and hears a new one only
  while the deck is not turning by itself. The dots are tabs, each named
  for its group, so it hears "Kitchen, tab, 4 of 5".
- Every card sits in the same place, the hidden ones still taking room, so
  the deck is as tall as its tallest card and nothing under it moves as it
  turns.
- The left and right arrow keys turn it while an arrow or the pause button
  has focus. Tab stops once on the dots, at the one on top, and there the
  arrow keys, Home and End move between them (`GroupDeck.tsx`).

### The headline: gentle nudges

*Decided 17 December 2026, the owner's pick "for now" from an outside
review's suggestions:*

- **The headline is "Gentle nudges that keep you moving."**, and under it
  "Organize alarms into groups, repeat them on any schedule, and hear what
  to do next — not just a siren." It replaced "Turn a thought into action,
  out loud.", whose "out loud" read as if you speak to the app, when it is
  the app that speaks, and which never said what nudgely is.
- **The line under them went:** "nudgely gives it a structure in seconds,
  then talks you through it…". Its "it" no longer pointed at anything, and
  the new sub-line, two lines on a laptop, had pushed the first screen to
  end at 879 px on a 1536 by 864 screen under the sandbox notice, so the
  page stopped snapping there. Without the line it ends at 841. The demo's
  "Made in seconds" says the rest.
- **The five sign-in pages carry the same headline** under the logo: sign
  in, create account, verify, forgot password and reset password.
- **"It started with one stubborn problem" opens with the owner's own
  story,** meaning to stand up every 50 minutes at a desk, managing the
  first, and forgetting until the workday ends. It replaced a paragraph about
  alternating unlike activities. It names a short attention span as one
  reason a single alarm is forgotten, and claims nothing about it: saying
  nudgely helps with a condition would be a performance claim, which
  Canada's Competition Act covers (section 74.01(1)(b)) and nothing has
  tested.
- The review also proposed a desk-break example in the Intervals pillar and
  on the first screen, and rewrites of the three cards under the story. The
  owner took only the headline and the story.

### An outside review of nudgely.ca

*Decided 23 December 2026, the owner's picks from an outside review of the
public site.* Each point was checked against the code and the live site
first.

**The bugs, all fixed:**

- **The first frame knows what the server says.** The server writes
  `demoMode` and `registrationOpen` into the page it serves, as a
  `nujly-boot` block (`src/api/src/http/webPage.ts`), and the web app shows
  them until `/health` answers, which then wins (`useServerFlags`). Until
  then the front page said "Sign-ups are closed on this instance." and the
  sandbox notice was missing until `/health` answered, and everything moved
  when it did. Where nothing has said, as under Vite's own server, the pages
  offer neither answer rather than guess.
- **The page head** has a description, link-preview tags and a favicon,
  where it had none. The preview picture is the headline and its line beside
  the day ring, 1200 by 630 (`src/web/public/og-image.png`). It names
  nudgely.ca, because a link preview needs a full address: the next rename
  changes it in `src/web/index.html`. The favicon is the logo's bell, white
  on the indigo, as SVG, ICO and a 180 px icon for phones.
- **The password toggle's name follows its word,** "Show password" and
  "Hide password", using the field's own label, and a line only screen
  readers hear says what happened. It was a toggle named "Show password"
  whatever it showed, which a voice user saying "click Hide" could not
  reach (WCAG 2.5.3). It is no longer `aria-pressed`, since a toggle's name
  must not change.
- **The story's three cards are three across from 900 px wide, and one under
  another below,** never two and then one on its own, which `auto-fit` gave
  between about 600 and 900 px.
- **Signed out, an address the app does not have says "Page not found",**
  with the front page and Sign in. The app's own addresses still ask for
  sign-in first (`lib/paths.ts`, which a test checks against `App.tsx`).
  Signed in, an unknown address still opens the dashboard.
- **The scroll reveal starts as soon as any of a part is on screen, and is
  quicker:** the last part of a scene is in place 0.6 s after it is reached,
  where it was 1.1 s after an eighth of it had passed the bottom of the
  screen.

**Three of its four suggestions:**

- **Where a nudge is heard:** a line under the closing button, "nudgely
  speaks from its page in your browser, so keep it open: in a tab on a
  computer, or on screen on a phone." The web app has no push, so it speaks
  only while its page runs, and a phone stops a page that is not on screen.
- **Hear it:** a button at the end of step 3's title in the first screen's
  demo, which speaks "Close the book. What do you remember?" in the
  browser's own voice, as a nudge does. It is not offered where the browser
  has no voice. A control may not sit inside a part hidden from screen
  readers, so the rest of the drawing is hidden part by part, and the button
  is no taller than the title, so the first screen is no taller.
- **The sandbox's shared account on the sign-in page.** On the public
  sandbox only, the sign-in page names `user-one@example.com`, the ordinary
  seeded user, and a button fills in its address and password. Never the
  administrator, who can see every account's address. It fills the form in
  rather than signing in, so it is plain which account it is.

**Not taken:** the demo's focus ring and text cursor stay, though the review
said they make it look like a form. Three findings were not bugs: the 503 on
a first visit is Render's free plan waking the service; the 401 from
`/auth/me` is the app asking whether anyone is signed in; and the demo's
figure had a caption all along, hidden on screen, which the review's tool
did not read.

These were chosen while building it, and the owner had not yet seen them:

- the line on where a nudge is heard: its words, and its place under the
  closing button rather than on the first screen, which has no room;
- Hear it's place and words;
- "Fill in the shared account", and filling in rather than signing in;
- one card under another on a tablet, rather than three narrow ones;
- the preview picture and the favicon.

**Still open:** anyone signed in as the shared account can change its
password in Settings, and a deploy does not reseed a database that has users
(`SEED_ON_START=if-empty`), so the button would stop working until the
database is replaced. The README's published details have the same problem
today.

No test case covers any of these; those are the owner's to write.

### The alarm wizard and the way home

*Decided 2 December 2026, at the owner's request:*

- The wizard's second step is **Timing**. It was Schedule.
- The time of day is **Now** or **Choose a time**, and Choose stays the
  default, so nothing changes for anyone who does not pick Now. Now is read in
  the alarm's own zone at the moment of saving, and a draft keeps the choice
  rather than the time. The server still receives a plain `HH:mm`, so R-11 is
  unchanged.
- Every page links back to the Alarm Dashboard: a **Dashboard** button in the
  top bar, and the name beside the logo. Until then the top bar had no way
  back, and only the browser's Back button returned there.

The default start date became today in the alarm's zone rather than in UTC at
the same time, because Now made the old one visible: in Toronto, UTC is already
tomorrow from 7 pm, so a Now alarm made in the evening would not have started
until the next day.

No documented rule or test case covers Now or the way home. Those are the
owner's to write, as with sequences.

### The dashboard: alarms as tiles

*Decided 2 December 2026, the owner's pick of three layouts:* the dashboard
shows every alarm as a tile, in a section per group, with the alarms in no
group first. A tile is dragged onto another section to move it, and clicked to
open it. Its menu offers Edit, Turn on or off, Move to each group, Take out of
its group, and Delete, because dragging needs a mouse and a phone or a
keyboard needs the same moves. The other two layouts were one grid with the
groups as targets above it, and tiles only for the alarms in no group.

- A move shows at once and goes back if the server refuses it (R-09, R-21),
  with the server's reason.
- The framework's dashboard page finds a group by the text of its
  `folder-row`. That id is on the group's header, not its whole section, so an
  alarm's name inside a tile can never make two groups match. Tiles for the
  alarms in no group keep `loose-alarm-row`, as the rows were before.
- The in-app preview browser's simulated mouse cannot start a native drag. The
  drag was checked by dispatching the drag events inside the page: the drop
  target lights, the move lands, and a refused move goes back.

No test case covers dragging or the tile menu; those are the owner's to write.

**Replaced on 17 December 2026** by "The signed-in app: a part from each
sample", below, once that is built. Dragging goes with the tiles.

### One design: the front page's

*Decided 14 December 2026, the first of the UX review's next steps once
installing was set aside:* the app takes the front page's design. Until then
it kept its September look, blue on grey with square boxes, and signing up
crossed from one product to another in a click.

- **One set of tokens,** at the top of `styles.css`: the front page's indigo
  `#4338ca` on its lilac ground `#f6f4fb`, with its ink, muted text and
  hairline. The front page's own copies (`--land-*`) are gone.
- **Corners grow with the thing:** 12 px for a field, 16 px for a tile, 22 px
  for a card or a dialog, 36 px for a front-page panel, and a pill for every
  button, badge and toggle.
- **Buttons are pills,** filled indigo for the one thing to do and outlined
  otherwise. The top bar sits on the ground; its pages show no box until the
  pointer is on one, and the page you are on is a white pill in indigo.
- **Fewer boxes inside boxes:** a tile is lilac inside the white card, with no
  outline, as the front page draws a group inside its panels; an alarm turned
  off is a dashed outline with nothing in it; tile and group menus are quiet
  until wanted.
- **A field's edge is 3:1** against white and against the ground
  (`--control-border`), as WCAG 2.2 asks of a control. The old hairline was
  about 1.4:1.
- **Headings use the front page's display face.**

The layout did not change, and on a phone the top bar still wraps to three
rows; the phone shell is a later step. On screen the front page is as it was,
but for its logo, which had been the app's blue.

### The signed-in app: a part from each sample

*Decided 17 December 2026, the owner's choice from the layout samples
canvas:* the signed-in app takes a part from each of the five app samples, A
to E, rather than one whole. Until all of it is built, the tiles above run
under the parts that are. From the top:

- **The top bar is sample A's:** the logo, then Dashboard, Configuration and
  Settings, and at the right **New alarm** and the account's initials.
  Administrators reach Admin, and everyone Sign out, from the initials' menu.
- **Then D's start:** the date and time, the heading **"What's on your
  mind?"** and a search box, "Start, find or make an alarm". The owner
  proposed the heading in place of the sample's "What do you want to start?":
  nudgely turns a passing thought into action.
  - It scrolls away with the page, and a search button then shows in the top
    bar; Ctrl K opens the search anywhere. It is not shrunk while the page
    scrolls, the kind of loop that made the front page flicker.
  - **Its first version finds, starts and makes.** Typing lists the matching
    alarms, sequences and groups, and Enter starts or opens the one
    highlighted. When nothing matches, Make opens the wizard with the typed
    words as the alarm's name. The chips under it are the person's recent
    ones. Reading phrases such as "tea at 4" was offered and not chosen. The
    microphone stays hidden until voice is built.
- **Then C's Running card and Up next,** always there, each folding to a
  bar; see "The dashboard's two cards". Until 22 December 2026 each showed
  only when there was something in it.
- **Then E's group cards,** each tinted its group's colour; see "The
  dashboard: a cover for each group". From 22 to 23 December 2026 each
  group was a tile of its own that folded.
- **Inside a group, each alarm is one of C's cards:** its name, what it does,
  a bar drawing its pattern, and one quick action, **play**.

**Play starts the alarm as if now were its start time.** The saved schedule
stays as it was, and Stop ends the run. What happens at the press follows
from how the alarm was set up; in the owner's words, play rings at once "only
if that alarm was configured to start with a ring":

- **Set for a time:** it rings at its start, so play rings at the press, and
  that ring counts toward its number of times. "Every 45 minutes, three
  times", pressed at 13:10, rings at 13:10, 13:55 and 14:40.
- **Set to Now:** its first ring comes one interval after saving, so play's
  comes one interval after the press: 13:55, 14:40 and 15:25.

Whether the alarm repeats makes no difference: one set for 07:00 rings once.
Play works on an alarm that is turned off, since off only stops it ringing by
itself. Alarms get runs for this, as sequences have, and a sequence's play is
its Activate. "Ring it once now" was offered and not chosen. So that play can
tell the two apart, the app remembers which alarms were set to Now; until
then it saved Now as a plain time.

**The card has no on/off switch.** Turning an alarm on or off stays in its ⋯
menu, and an alarm that is off is drawn differently. The switch was chosen
with play earlier the same day and dropped later that day, the owner's choice
on a recommendation: beside play, on and playing looked alike, and play is
what nudgely is for. It can come back when scheduled alarms matter more,
perhaps as one switch for a whole group.

*Decided later the same day:* **the wizard's Now counts its rings the same
way.** It rings as many times as set, the first one interval after saving, as
play does from the press. Until then the count began at the minute of saving,
already past and never rung, so "Now, every 45 minutes, after 3" rang twice.
Found on 13 December 2026, while checking the front page's example against the
app.

**Each group keeps a colour:** one of nine, or any other picked with a hue
slider. A new group takes the next of the nine not in use.

**An alarm moves by choosing a group from a list.** Its ⋯ menu, and the alarm
itself when selected, offer Move, which opens every group to pick from.
Dragging goes: a group's alarms no longer share a screen with the other
groups.

**The sign-in pages keep their layout,** with PR 47's colours, corners and
buttons, as the rest of the app has.

**The top of the dashboard was built on 17 December 2026:** the top bar, the
start with its search, the Running card for sequences, and Up next. The group
cards and alarm cards come after alarms get runs, and the tiles stay below
until then. These were chosen while building it, and the owner had not yet
seen them:

- **Narrower than 861 px, the pages move to a bar along the bottom,** as
  sample A's phone draws it, and the top keeps the logo, the search and the
  initials. The full top bar needs about 780 px once the search shows, and a
  scrollbar can take 17 px more.
- The top bar stays pinned while the page scrolls.
- On a group's page, the top bar's New alarm makes the alarm in that group.
- **Make is always the last choice,** not only when nothing matches. It opens
  a fresh wizard with the name, cut to an alarm name's 80 characters. An
  unfinished draft stays until the new alarm reaches its second step, which
  saves the new one in its place.
- The chips are the last five things chosen in the search, and act at once.
- A sequence that is already running opens Configuration, rather than
  starting again.
- **Up next looks a day ahead,** the most the server gives, and shows five
  alarms, each once, at its next ring. It shows no sequence steps; the
  Running card has those. What fills it when fewer are due is in "The
  dashboard's two cards".
- The dashboard is 1200 px wide, as the samples draw it, so the Running card
  and Up next sit side by side.
- Administrators' item in the initials' menu is called **Accounts**, the
  heading of the page it opens.

**Play was built on 17 December 2026,** on the tiles until the alarm cards
come: a play button on each tile, which turns to Stop while its alarm plays, a
Running card for an alarm as for a sequence, and Now's count. These were
chosen while building it, and the owner had not yet seen them:

- **A run is one day of the alarm's pattern, laid out from the press,** in
  elapsed time, with the window's length kept: "every 45 minutes from 09:00
  to 17:00", played at 20:00, rings until 03:30. A number of times caps it.
- **While an alarm plays, its own scheduled rings wait** from the press until
  its last ring, so the two never interleave.
- **A run stays open 30 seconds after its last ring,** so the browser's poll
  can still hand that ring over. Playing again is refused until every ring
  has come due, and then starts afresh.
- **Now's silent start applies on every day the alarm is scheduled,** not
  only the first: one made with Now at 13:10 rings from 13:55 each day.
- **An alarm made with Now whose window holds no ring is refused** when
  saved: one made at 16:50, every 45 minutes until 17:00, would never ring.
- **A run follows edits made while it plays,** since its rings are worked out
  from the alarm as it is now.
- **A self-destructing alarm is not removed while it plays.**
- **The API says play and stop,** `/alarms/{id}/play` and `/stop`, not
  activate, which reads as turning it on.
- **An alarm made with Now, opened in the wizard, keeps Now until its time is
  changed,** and says so under the time.
- **A play that rings once shows no Running card:** its ring comes at the
  press, so there is nothing to wait for.

No test case covers play or Now's count; those are the owner's to write.

### The dashboard's two cards

*Decided 22 December 2026, at the owner's request:* the Running card and Up
next are always on the dashboard, and each folds to a bar. Until then each
showed only when there was something in it. The owner chose or described
each of these:

- **Each card folds under a down arrow** at its corner, into a bar one line
  high, and the arrow, pointing up, opens it again. Folded, the Running card
  is a small player: "Running", and at the end a small round Stop and a
  timer, how far into the wait for the next ring against the whole wait,
  "12:03 / 45:00". Up next's bar shows its next ring. The choice is kept in
  this browser.
- **While nothing runs, the Running card shows the last run** on the same
  blue card, with only the words changed: **"All quiet"**, its name and
  pattern, "Stopped at 04:31 PM. Play it again, or pick something new.", and
  **Play** where Stop was. Before anything has run it says only **"Nothing
  running"**. The owner picked "All quiet" from three wordings; the others
  were "Nothing running" with "Go again?", and "What's next?". The heading
  was "Nothing has run yet" until the owner chose "Nothing running" later
  the same day. The line under it had also pointed to a sequence in
  Configuration, which a newcomer would first have to make, so that part
  went at the same time, and the rest, "Press play on any alarm below, and
  it counts down here.", on 23 December 2026, the owner's choice.
- **Up next keeps its five rows.** When fewer than five alarms are due in the
  next day, the rest are the alarms that rang most recently, in the last day,
  by their schedule or by play, newest first and each once, under
  **Earlier**. An alarm due again takes its row back.
- **Every tile draws its day:** a mark for each ring, as sample C's "Stand
  up" does, and one mark for an alarm that rings once a day. Step 4's alarm
  cards are to reuse it.

**The first version was changed the same day, once the owner had seen it.**
It hid a card with a Hide button, left a note with Undo in its place, and had
a switch for each card in Settings; folding replaced all three, since the bar
is the way back. And its quiet card was white, labelled "Last run", so that
blue meant running; the owner wanted it to look like the running card.

These were chosen while building it, and the owner had not yet seen them:

- **The bar's small button is a tile's play button:** Stop while the run
  goes, and Play, for the last run again, when all is quiet.
- **The bar names what runs,** beside "Running", so its Stop says what it
  stops. A long name is cut short. On a phone, "finished" or "stopped" before
  a quiet bar's time is left out for the name's sake, but still read out.
- **The timer counts up,** as a player does: for a sequence, the step so far
  against the step's length.
- **One card folded, each takes the row; both folded, the bars share it.**
- **Several runs at once share one arrow,** on the first, and folded, each
  has its own bar.
- **The arrow keeps the focus** while the card changes under it.
- **Folded cards are kept per account,** under `nujly:folded-cards:` and the
  account's id, so two people sharing a browser each keep their own.
- **Earlier counts a scheduled ring only for an alarm that is on now,** and
  only since the alarm was made. A ring from play counts whether the alarm is
  on or off, as play works on both, and says "played".
- **"Rang" means it came due.** The server cannot tell whether anyone heard
  it. Nothing new is stored: `/me/recent` works the rings out as every
  occurrence is.
- **A run ends at its last ring or step,** not when the server closes it,
  which is 30 seconds later at the soonest. A run stopped before then ends at
  the stop. So a play that rings once goes straight to All quiet.
- **Before anything has run, the ring reads 0:00** and nothing more. It
  said "nothing yet" under it until the owner asked for that to go.
- **More than 24 rings in a day draw a comb** rather than a mark each: an
  alarm every 2 minutes from 9 to 5 rings 241 times. A single mark sits at
  the left.

No test case covers the two cards, folding them, Earlier or the marks; those
are the owner's to write.

### Each group a tile that folds

*Decided 22 December 2026, at the owner's request:* on the dashboard, each
group is a tile of its own inside Your alarms, and folds under a down arrow,
as Up next does, to its header: its name, how many alarms it has and how
many of them are on. Until then a group was a heading over its alarms, with
a line between.

These were chosen while building it, and the owner had not yet seen them:

- **The tile is white with a hairline,** as Up next is, and the alarm tiles
  inside stay lilac. Step 4's colours are not built.
- **The arrow sits at the end of the header,** after the group's menu, and
  keeps the focus while the group folds or opens.
- **Everything starts open.** Folded groups are kept per account in this
  browser, under `nujly:folded-groups:` and the account's id.
- **A folded group still takes a dropped alarm,** and stays folded; the
  message says where the alarm went.
- **The alarms in no group stay at the top, outside any tile,** as R-20 has
  them, and do not fold.
- **On a phone, a long name wraps** over the counts, and the menu and the
  arrow stay at the right.

Step 4's plan has a group's alarms leave the dashboard for the group's own
page, and dragging go with them. How these tiles become its tinted group
cards, and whether that still holds, is the owner's to settle.

No test case covers folding a group; that is the owner's to write.

**Replaced on 23 December 2026** by "The dashboard: a cover for each group",
below. Folding goes with the tiles.

### The dashboard: a cover for each group

*Decided 23 December 2026, the owner's choice of two:* the dashboard shows
each group as one of sample E's covers, tinted in the group's colour, with
its name, how many alarms it has and how many are on, and on top the alarm
in it that is playing or rings next. The cover opens the group's page. The
folding tiles of the day before go, and dragging with them: an alarm moves
by choosing where it goes from a list. The other choice was to keep the
folding tiles and tint them.

These were chosen while building it, and the owner had not yet seen them:

- **The nine colours, in the order new groups take them:** the brand's
  indigo, then sample E's amber, green, coral and slate, then sky, rose,
  teal and olive. Once all nine are taken, a new group takes the one the
  fewest groups have. The groups that already existed took them in turn,
  in the order each person made them (migration 0016), and the seed's do
  too.
- **A cover is not drawn in the colour itself.** Its tint, and the ink of
  its name, take the colour's hue at fixed lightnesses in OKLCH, so any
  colour from the slider reads at over 6:1 and the counts at over 7:1.
- **The colour is set from the group's ⋯ menu, Colour,** with the nine as
  swatches, the hue slider, and the cover drawn as it will look. A new
  group is not asked; it takes the next of the nine.
- **The cover's alarm** is one that is playing, with "Running" and the ring
  it waits for: "2 of 3 at 01:55 PM". Else the next to ring in the coming
  day, as far as Up next reads ahead, with its time, and "next" if no
  alarm anywhere rings sooner. Else the first alarm that is on, at its
  time, and "No alarms yet" for an empty group. A second card shows behind
  it when the group has two or more alarms. The rings come from Up next's
  own request, so listing the groups works out none.
- **The alarms in no group stay at the top, as tiles,** not in sample E's
  dashed "Not in a group" cover: R-20 lists them "at the top level", and
  the framework's spec for it checks that no group stands in for having
  none. The covers sit under them, where the group tiles were.
- **Move opens a list** of Not in a group and every group, each with its
  colour, and the alarm's own place marked "where it is now" and not
  offered. It replaces "Move to" each group and "Take out of its group" in
  a tile's ⋯ menu, and each row on a group's page has it too.
- **The group's page keeps its table,** and its heading takes the group's
  colour. The owner's choice had the page show the alarms as C's cards,
  which waits: the table carries A-05's switch and A-08's checkboxes,
  which C's card of 17 December has no room for, and the framework's page
  object reads it. Both are the owner's to change.
- **A cover keeps the group row's ids,** on its header only, so the
  framework's dashboard page finds a group, its link and its menu as
  before, and an alarm's name on a cover never makes two groups match.
- **"Running" on a cover is the Running card's indigo,** not sample E's
  green, so running is one colour throughout the app.
- **After a move the focus goes to where the alarm went:** the cover of
  its new group on the dashboard, or the page's heading on a group's
  page, since the button that opened the list leaves with the alarm.
  Closed without a move, Move and Colour give the focus back to the
  button that opened them. Delete, from the same menus, left it on the
  page itself, until "Dialogs give the focus back", below.
- **Colour opens on the swatch already chosen,** and the slider says its
  hue in a word, so a colour from it reads "Your own red".

Still open, and the owner's to settle:

- **C's cards on the group's page,** and with them whether A-05's switch
  and A-08's checkboxes stay.

No test case covers the covers, their colours or Move; those are the
owner's to write.

### An outside review of the signed-in app

*Decided 25 December 2026, the owner's picks from an outside review of the
signed-in app.* It was made against the live site, which still ran the build
from before PRs 53 to 57, so each point was checked against the code and a
local build first.

**Taken:**

- **Play on each alarm on a group's page.** The covers had left the alarms
  in a group with no play button anywhere, since only the alarms in no
  group keep tiles. Each row of the group's table now starts with Play,
  Stop while it plays.
- **Opened from inside a group, an unfinished draft resumes in that
  group.** Until then it kept the group it was started in, usually none,
  wherever New alarm was pressed. It still resumes, as A-03 has it. The
  dashboard's New alarm names no group, so there the draft keeps its own.
- **Turn all on and Turn all off in each group's ⋯ menu on the
  dashboard,** as the front page promises: "switch a group's alarms on or
  off together". Until then it took Select and Enable selected on the
  group's page. Chosen over a switch on each cover, and over rewording the
  front page.

These were chosen while building it, and the owner had not yet seen them:

- **Each of the two is offered only when it would change something,** so
  a group whose alarms are all on offers only Turn all off, and an empty
  group neither. They come first in the menu, above Rename.
- **Only the alarms that change are sent,** a hundred at a time, the most
  `/alarms/bulk-enable` takes, and the message says "Every alarm in
  "Work" is on." Turning on skips the overlap check, as turning one alarm
  on does (`docs/decisions/0004`).
- **A row's Play says its word,** "Play" or "Stop", beside the icon, and
  is the row's one filled button. A tile's play button is the icon alone.

**Confirmed and not taken, for now:**

- Cancel asks "Discard your changes?" after a weekday is unticked and
  ticked again, though nothing changed: the day goes to the end of the
  list, and the form is compared as text.
- The notifications switch in Settings has no label beside it, only "On"
  or "Off" inside it, and its name flips between "Turn notifications on"
  and "Turn notifications off". Showing "Off", it is named "Turn
  notifications on", so a voice user saying "click Off" cannot reach it
  (WCAG 2.5.3).
- Send a test notification says nothing on the page afterwards, and it
  fires while the switch is off, when alarms would not.
- Deletes and signing out show as failed in the browser's network panel
  (`net::ERR_ABORTED`) though the server did the work, because the web app
  never reads an empty (204) answer. Reading it is one line.
- On a 1280 by 800 screen, the browser's own bars push the wizard's Back,
  Next and Cancel below the fold.

**Suggested and not taken:** renaming Configuration to Sequences or
Routines; a tooltip on the play button, and 44 px play buttons on touch
screens; and a running sequence's step and countdown on the Configuration
page, which the dashboard's Running card already shows.

**Not bugs, or left as they are:**

- The ⋯ menu's delay of over 200 ms did not reproduce: the menu is on the
  page 6 ms after the press.
- The 401 on the front page is the app asking whether anyone is signed in,
  as the review of 23 December found. The ResizeObserver warning comes from
  the front page's snapping, left alone after the flicker.
- The Ctrl K badge is already hidden on touch screens; the review's 390 by
  844 was a narrow desktop window, which has a keyboard.
- The "Drag an alarm onto a group" hints go with dragging, in PR 57, and
  the line on how a nudge reaches you came with PR 55. Neither was live.
- No generated voice: it is a paid-tier feature, and the speech service is
  not deployed.

No test case covers Play on a group's page, Turn all on or off, or the
draft's group; those are the owner's to write.

### No two alarms ring at once, and the wizard shows where they would

*Decided 23 December 2026, by the owner:* R-08 stays as it is. Two alarms
that are on, in one group, may not ring at the same moment, and the alarms
in no group count as one group. nudgely is for getting on with a task
without interruption, so an overlap makes no sense. What changes is that
whoever makes the alarm sees where it would overlap, properly. Until then
the wizard said only, at Create, that it "would fire at the same moment as"
the other, in a message that went after five seconds and never said when.

*Decided later the same day, by the owner:* **R-08 covers every alarm a
person has, whatever group it is in.** The reason, getting on with a task
without interruption, holds across groups, so no two alarms that are on may
ring at the same moment anywhere. Until then it held within one group at a
time, with the alarms in no group as one more group. The README's R-08 says
so.

It came up beside the owner's own alarm "123", every minute from 17:32 to
17:55, every day. A second alarm with no group, made with Now at 17:35 and
repeating every 10 minutes until 17:55, was refused. Now's first ring is
silent, so it would have rung at 17:45 and 17:55, which "123" rings too.

These were chosen while building it, and the owner had not yet seen them:

- **From step 2, where the time is set, a notice above Next and Create**
  names each alarm it would ring with and its group, the times of day on
  its own clock, from when, and how often: "123 (not in a group) at 05:35
  PM, 05:45 PM and 05:55 PM, from today: 270 times in the next 90 days."
- **Review marks every shared ring** in When it rings next: its time in red,
  and "Overlaps with 123" beside it.
- **Nothing is disabled.** Next and Create work as before, and Create is
  still refused, with the same message, after which the notice is checked
  again.
- **It never suggests another group,** which cannot help, since every group
  counts. It suggests a different time, or a different repeat.
- **It is checked once the schedule settles,** 300 ms after a change, and
  only once Next would let it through, so a half-set window asks nothing.
- **An alarm edited while it is off is told it can still be saved,** as
  R-08 allows.
- **The server answers with the check Create runs,** at `POST
  /alarms/conflicts`, so the two cannot disagree. It refuses a schedule the
  person's tier refuses.
- **A refusal names the other alarm's group,** since it may be one the
  person is not looking at: "This alarm would fire at the same moment as
  "Standup" in Work.", or "…, which is not in a group."
- **A group's Conflicts panel lists every overlap one of its alarms has,**
  with an alarm in the same group, in another or in none, and names the
  other's group when it is not this one.
- **Screen readers hear one line** when the alarms it meets change, not the
  whole notice each time a count moves.

No test case covers the notice; that is the owner's to write.

Three things are still open, and settling them is the owner's call:

- **Turning an alarm on skips the check,** by `docs/decisions/0004`, so the
  group's Conflicts panel has something to show.
- **Play is never checked.**
- **A group with one alarm shows no Conflicts panel** (A-08, written when
  one alarm could not collide with anything), so an overlap with an alarm in
  a group of one shows only on the other alarm's group, and only if that
  group holds two or more.

### Dialogs give the focus back

*Decided 24 December 2026, by the owner:* closing a dialog gives the focus
back to what opened it, and after a delete, to the same button on the next
item. Until then every dialog but Delete account's left the focus on the
page itself, so a keyboard or screen-reader user lost their place: a modal
Radix dialog gives it back only to its Dialog.Trigger, and only Delete
account has one.

These were chosen while building it, and the owner had not yet seen them:

- **With no next item, the one before takes the focus.** With neither, it
  goes to the list's own button: New group after the last group or the
  last alarm in no group, and New alarm after the last alarm on a group's
  page.
- **A dialog opened from a ⋯ menu goes back to that ⋯ button,** since the
  menu has gone, and **one opened from a plain button, or by Ctrl K, to what
  had the focus,** as the browser's own dialog element does.
- **A saved rename goes back to the group's ⋯ button, and a new group to New
  group,** not to the group it made.
- **A choice that opens another page gives the focus back only if what had
  it is still there.** The top bar's Search button is on every page, so a
  search result opened from it leaves the focus there. The wizard's Cancel
  goes with the wizard, so after Discard the focus is left on the page
  itself, as after any link.

No test case covers it; that is the owner's to write.

### Start, and the Sequences page

*Decided 28 December 2026, by the owner:*

- **The button that runs something says Start,** beside Stop, wherever it is:
  the Running card, the tiles, a group's page and the sequences. Until then it
  was Play for an alarm and Activate for a sequence, while the search already
  said Start. The message follows: "Squats" started.
- **The Configuration tab is Sequences,** and so is the page's title. The
  owner's first idea was Templates, but the template cards showed only until
  the first sequence was made, and after that the page lists one's own.
- **The template cards stay on the page for good,** below one's own sequences,
  under the heading Templates. Until then the only way back to them was to
  delete every sequence. Their button says **Use template**, in place of "Use
  this". Select, the owner's first idea, already names the tick boxes on a
  group's page.

These were chosen while building it, and the owner had not yet seen them:

- **Only what a person reads changed.** The API keeps `/alarms/{id}/play` and
  `/sequences/{id}/activate`, and the test ids keep `play` and `activate`. So
  the older sections of this file, which say Play, Activate and Configuration,
  still name the code correctly, but not the screen.
- **In Earlier, a ring that came from Start says "ran",** where it said
  "played". "Started" would be wrong: the time on the row is the latest
  ring's, and an alarm may have rung several times since it was started.
- **Starting an alarm that is running is refused with "That alarm is already
  running.",** as a sequence is.

No test case covers these; those are the owner's to write.

## Deployment

**Render deploys do not happen on push.** Pushing to `main` does not make it
live; a deploy is a separate manual step. Never state that a change is live
without checking — the served asset hashes against a local build will tell you.

**The database is on Render's free plan, and free databases expire about 30
days after creation.** The first one, created 25 September 2026, expired in late
October and took the site down: the app migrates and seeds at boot, so with no
database it never becomes healthy and requests simply hang. Its replacement,
`alarm1-configurator-db`, created 1 November, was suspended by Render on
1 December the same way.

*Decided 1 November 2026:* replace it with another free Render database rather
than pay or move providers - accepting that it will expire again roughly 30 days
after creation. When the site goes down with requests hanging rather than
erroring, check the database's status in the Render dashboard first. The current
one is `nudgely-db`, created 2 December 2026, so it expires around 1 January
2027.

**To replace it, in this order.** Nothing is carried over: every account and
alarm on the site goes with the old database. Doing it before the old one
expires picks the moment, and the site is down only from step 1 to step 3.

1. Delete the old database, at the bottom of its **Info** page. The free plan
   allows one active database in a workspace, so the new one cannot be made
   beside it.
2. **+ New → Postgres**, on the free plan, in the service's own region. It needs
   a new name, because Render will not reuse an expired database's: the next is
   `nudgely-db-2`, with `nudgely_db_2` as its database and `nudgely_db_2_user`
   as its user. Those two cannot be changed later.
3. On the service's **Environment** page, set `DATABASE_URL` to the new
   database's internal URL and choose **Save and deploy**. Boot recreates the
   schema and the demo seed.
4. Sign up again with the owner's address, and demote the seeded administrator;
   see "The owner's account".
5. Only then change `render.yaml` to match: the name in two places,
   `databaseName` and `user`. Render reads that file on every push to `main`
   that changes it, deploys, and overwrites settings that differ from it. So a
   name with no database behind it could take the site down.

The order was checked against Render's documentation on 28 December 2026.

**Production runs in the container.** The Render service builds the
Dockerfile's `api` image, which is the image CI's `container` job builds and
starts on every push. `render.yaml` says `runtime: docker`.

*Decided 10 November 2026:* the whole application runs in containers locally
and in CI. `docker compose up --build` starts PostgreSQL, Mailpit, the API and
the speech service, built from one Dockerfile with a target per service (`api`
and `speech`). CI's `container` job builds that stack on every push and pull
request, starts it, and checks it from outside.

That job exists because the Dockerfile went six weeks without being run and
fell behind the code unnoticed. Read again before its first run, it predated
the speech service, copied root `tsconfig*.json` files that do not exist, used
an entrypoint script that had CRLF line endings in the Windows checkout, and
mounted the database volume where PostgreSQL 18's image refuses one.

*Decided 11 November 2026:* production moved onto the `api` image. Until then
Render ran its native Node runtime, because the image had never been run. CI
now proves the image on every push, so that reason no longer held.

The switch was made in place: **Settings → Build → Source → Edit**, with the
runtime set to Docker. So the service, its environment variables, its database
and its domains (`nujly.com`, `www.nujly.com`) are all unchanged. To roll back,
use the same dialog with runtime **Node**, build command
`npm ci --include=dev && npm run build` and start command
`npm start --workspace @nujly/api`.

Some things the container does not change:

- Deploys are still manual.
- Render sets `PORT`, and the API reads it.
- Render ignores the image's `HEALTHCHECK` and uses `/api/v1/health`.
- The speech service is still not deployed.

### Email

*Decided 18 November 2026:* the site sends from `nujly <no-reply@nujly.com>`,
through Brevo. Until then it sent from the owner's personal address, which
Brevo had verified as a sender. nujly.com has no mailbox, so a reply bounces.

- **nujly.com is authenticated in Brevo,** so the mail is signed for
  nujly.com and passes DMARC. Brevo wrote its records into Cloudflare itself:
  a `brevo-code` TXT record, DKIM CNAMEs at `brevo1._domainkey` and
  `brevo2._domainkey`, and DMARC at `_dmarc` with `p=none`, reporting to
  Brevo. Like the web records, they are DNS only.
- **It is not branded.** Brevo's branded subdomain only rewrites tracking
  links and images, and these emails are plain text with neither
  (`src/api/src/mail/messages.ts`).
- **`MAIL_FROM` is set in the Render dashboard,** not in `render.yaml`, which
  marks it `sync: false` so a sync never overwrites it. Its address must be
  one of Brevo's verified senders. The owner's personal sender was deleted
  from Brevo, and mail sent from it afterwards was accepted and then failed.

**"A new code is on its way" means Brevo accepted the request, not that the
email went out.** Brevo can accept a message and fail it afterwards, and the
site only learns of a refusal made on the spot, which is when it says "The
code could not be sent". What really happened is in Brevo, under
**Transactional → Logs**: the From column and each message's events.

## Verifying a change

CI runs **this** repository's lint, which is not the test framework's. Running
the framework's and reporting it clean left this repository's CI red for four
commits.

```bash
npm run lint        # all three workspaces: @nujly/api, @nujly/web, @nujly/speech
npm run typecheck
npm test            # vitest
npm run build
```

None of these touch the Dockerfile or `docker-compose.yml`. CI's `container`
job is what checks those. Production runs the `api` image, so a change to the
Dockerfile is a change to production.

A change to `src/web/` needs a rebuild and a restart before the test framework
will see it — the API serves the built assets.

## Test support

The hooks under `/api/v1/test/*` are gated by `TEST_SUPPORT` and are off in
`render.yaml`, because they need no authentication — with them on, anyone who
read the README could reset the public demo.

Running locally for the test framework:

```bash
TEST_SUPPORT=1 REGISTRATION_OPEN=1 npm start --workspace @nujly/api
```

## The owner's account

*Decided 24 November 2026:* the owner's account on the deployed site is an
administrator on the advanced tier. `ADMIN_EMAIL` names it. It is set in the
Render dashboard, and `render.yaml` marks it `sync: false`, because the
repository is public and the address is personal.

Until then every account on the site was an ordinary user on basic, which
cannot repeat within a day. The only administrator was the seeded
`admin@example.com`, and only an administrator can change a role or a tier.

The account is promoted at every boot and the moment its address is
confirmed, so a replaced database needs nothing more than signing up again
(`src/api/src/domain/owner.ts`). Since every boot re-applies it, a demotion by
another administrator lasts only until the next deploy. Only a confirmed
address counts: until its code is entered, the account could belong to anyone
who typed the address in.

**The seeded administrator is still there,** and its password is published in
the README. Anyone can sign in as it, see every account's address and name,
change any role or tier, and suspend any account but its own. Removing it from
the deployed seed was offered; the simpler fix was chosen instead. Demoting it
from the Admin page closes the hole until the database is next replaced, when
the seed brings it back.

Nothing in the documented rules mentions the owner's account, so no test case
covers it. It was checked by running it.

## Where things stand

*Last updated 11 November 2026. Update this when it stops being true.*

The application is covered by two test stacks in the
[nujly-test-framework](https://github.com/TestNinja007/nujly-test-framework)
repository — 78 Playwright specs across three engines and 68 pytest tests
against the database — plus 262 tests here: 246 in the main API, 166 of them
one matrix comparing the engine with its old walk, and 16 in the speech
service, including the contract tests between the two.

**R-07 failed from 1 November 2026 until 8 November, with no code changed.**
The engine took Luxon's answer for a repeated hour, and Luxon's answer depends
on the date the code runs — see the last convention at the end of this file.
In the product it meant an alarm in the repeated hour would go off twice, once
in each pass. No stored data was affected: occurrences are computed, never
stored. Filed as DEF-23 in the framework's defect register. The framework's
TC39 caught it first: the nightly run failed on it every night from 1 November
until the fix was merged on 8 November. The fix went live with the deploy of
11 November 2026.

**It is two services now, not one.** Generated speech runs as its own service
under `src/speech`; see "The speech service" below. Everything else is still a
single application, deliberately.

**23 defects found, 21 fixed, 1 open, 1 by design.** The open one is DEF-08:
multi-second maxima on database-backed endpoints under load, cause not
established. Its symptoms reach this repository as pool acquisition failures,
which now answer 503 with `Retry-After` rather than an unhandled 500 — correct
reporting of a fault, which is not a fix for it. The recurrence engine was
measured as a suspect and ruled out; see "Where the engine starts walking".

### Sequences: built, and not yet covered by a test

The mechanism works end to end — the chain fires on relative time, speaks each
step, stays silent through a pause, runs its cycles and closes its own run.
Verified by driving the interface with the voice and notifications recorded.

**It has no requirements and no test cases.** Nothing in the documented rules
mentions a sequence, so the traceability matrix does not know the feature
exists, and the suite would not notice if it broke. Those are the owner's to
write; two cases suggest themselves, because both are bugs that got past the
unit tests and were only found by running the thing:

- Activating a sequence must fire its first step. It is due at the instant of
  activation, so a poll arriving milliseconds later had already passed it — the
  symptom was pressing Activate and nothing happening.
- A finished run must stop reporting itself as running. It only closed on a
  scheduler poll, and the interface reads `/sequences`.

Also untouched: the tier cap (one sequence, five steps on basic), and what
Deactivate should offer beyond stopping immediately.

### Waiting on a person rather than on code

**Verification and reset codes are stored as issued, not hashed**
(`src/api/src/auth/verification.ts`, `passwordReset.ts`). No documented rule
says otherwise, so it is not a defect; it should be a decision. The reasoning
both ways is in the test that pins the current behaviour.

### Running it locally

The test framework needs this application up with its hooks on, and nothing
restarts it automatically. A stopped application makes the pytest layer skip
almost everything, which is easy to misread as the tests having changed.

```bash
npm run build
TEST_SUPPORT=1 REGISTRATION_OPEN=1 npm start --workspace @nujly/api
```

## Alarm sequences

*Decided in conversation 9 October 2026, before any of it was built.*

A new feature, and a new concept rather than a variation on an alarm. A
**sequence** is an ordered chain of steps that starts when somebody presses
Activate and runs on **relative** time — "one minute from now, then forty-four
minutes after that" — where every alarm today fires at a wall-clock time. It
lives in its own **Alarm Configuration** tab.

The worked examples it has to serve:

- *Morning stretch* — back stretch 30s, pause 10s, hip stretch 30s, pause 10s,
  leg stretch 5s. One pass, then it stops.
- *Stand up* — every 45 minutes for eight hours, speak "stand up", a minute
  later speak "now go back to work", and at the end of the window speak
  "you're done for the day" and deactivate.

### The two decisions made up front

**Available on the basic tier, with a cap.** One sequence and five steps on
basic; more on paid tiers. Chosen over gating it entirely *because of
testability*: within-day repetition is gated to paid tiers, paid tiers are out
of scope, and that is exactly why R-26 and TC45 are uncovered. Putting
sequences behind the same gate would have made a much larger feature
unverifiable from the day it shipped. A cap keeps it reachable by the suite and
still leaves something to upgrade for.

**Completion tracking is a later slice.** The check-mark prompt after each
action, the log, and partial credit are wanted, and are not in the first build.
The sequence has to run before the design for recording that it ran is worth
settling.

### Deliberately still open

The user expects to settle these while it is built, not before:

- What Deactivate offers — stop after the current sequence, stay on, or auto
  shut off.
- Whether a sequence can occupy a calendar slot against a daily goal. Named as
  wanted and explicitly deferred.

### What already exists and should not be rebuilt

Within-day repetition is already in the schema and the API: `repeat_every`,
`repeat_unit` (seconds, minutes or hours), `end_time_of_day`, with a ceiling of
3,600 occurrences a day. Most of the *stand up* example is expressible as one
existing alarm with a spoken message. What sequences add is the chain, the
relative timing, the closing step and — later — the tracking.

## The speech service

*Decided in conversation 20 October 2026, and built the same day.*

Server-generated speech was **extracted into its own service** under
`src/speech` — the one part of the application run as a microservice.
Everything else stays a monolith, deliberately.

### Why, stated honestly

The application does not need microservices: one app with one owner has none of
the problems they solve. This is done **to learn and demonstrate microservices
testing** — contract tests, a service tested in isolation, behaviour when a
dependency is down. That is a legitimate reason, and it is the one to give.
"The app needed microservices" would not be true.

### Why speech, and not mail or a full conversion

Measured, not guessed. Speech was ~370 lines owning exactly one table
(`speech_audio`), which nothing references, and **no backend code outside it
imported it** — its only consumer was the browser. Mail was tangled into four
callers including the health check, which is how DEF-02 happened. Converting
everything would rewrite a working application for no product benefit.

### The shape

- **The browser does not change.** `/speech`, `/speech/:id` and
  `/speech/settings` keep their exact external shape.
- **The main API keeps the user's concerns** — signing in, the tier gate, the
  per-user rate limit — and calls the speech service over HTTP.
- **The speech service owns the speech concerns** — the provider, the cache,
  the bytes — behind a service token, so the main API is its only caller.
- **When the speech service is down or unconfigured, speech degrades rather
  than fails**: settings report it unavailable and the browser uses its own
  voice. That fallback already existed; it now also covers a dependency being
  down.

### Data: schema per service

The speech service owns a `speech` schema and touches nothing else; the main
API's schema no longer holds speech data.

This is **schema per service** on a shared server — one of the three recognised
ways to keep a service's data private, alongside private tables and a database
server per service. It was chosen because the local database user can create a
schema but not a database or a role. **The isolation is therefore by convention
and by test, not by permission**: both services connect as the same role.
Making it a permission boundary needs one superuser command — a separate role
owning the `speech` schema — and is the upgrade path, not done.

### Testing

- **Contract tests (Pact)** check the main API's expectations of the speech
  service against what the service really returns, without running both. They
  need no database: the service's storage sits behind an interface with an
  in-memory implementation.
- **The speech service is tested in isolation**, with the mock provider, so
  nothing depends on ElevenLabs being up or a quota being unspent.
- **The database layer verifies what is stored**, in the speech schema.

**Generated speech is a paid-tier feature** (`generatedSpeech: false` on basic),
and paid tiers are out of scope. So the full path *through the main API as a
user* stays untested by the suite, as R-26 does. The service and the contract
between the two are fully testable, which is what this extraction is for.

### What building it found

- **A security test that tested the opposite of its claim.** The "fails closed
  without a token" test called `configWith({}, undefined)` - and passing
  `undefined` to a parameter with a default *uses the default*. It configured a
  token and checked the open path. Fixed, then proved by breaking the server to
  fail open and watching the test catch it.
- **A contract that was too narrow.** The audio interaction first pinned
  `audio/wav`, which is only what the mock provider makes; ElevenLabs returns
  `audio/mpeg`. It would have failed the first time it met real audio, and it
  constrained bytes the main API never reads. It now specifies a status and an
  audio Content-Type, nothing more.
- **Database tests that passed for the wrong reason.** Helpers that asked about
  a table by name alone quietly found the speech service's copy once the table
  existed in two schemas. Every schema question now names its schema.

### Still open

- **Deploying the speech service.** `render.yaml` still describes one service.
  Production behaviour is unchanged by the extraction - generated speech was
  already off there, since `TTS_PROVIDER` was never set - so nothing broke, but
  the speech service exists only locally and in CI.
- **A separate database role for the speech schema**, which would make the
  isolation a permission rather than a convention. Needs a superuser.
- **Test cases for it.** Like sequences, the speech service has no requirements
  and no designed cases - only the engineering tests written alongside it.

## Where the engine starts walking

*Decided 17 November 2026.*

The recurrence engine used to walk every candidate date from an alarm's
`startDate` on every query, so a query cost more the older the alarm: roughly
linear in days since the start, and in occurrences per day. It was measured on
8 November as a suspect for DEF-08 and **ruled out**: under DEF-08's own
conditions it cost about 17 ms per `/me/upcoming`, and the load profile peaked at
384 ms. It was still the ceiling on that profile, though - the same code ran at
841 requests a second with the seed one day old and 159 with it four months old -
and extreme start dates made a single request very expensive.

**The engine now starts a day before the requested window**, unless
`endAfterOccurrences` is set: a count starts at the very first occurrence, so
that walk still begins at `startDate`, and stops once the count is spent. The
day of margin is for R-06 moving a late time past midnight (Greenland springs
forward at 23:00). Results are unchanged, which the engine tests check against
the old walk across every rule and five zones' transitions.

Chosen over a floor on `startDate`, which needed new product rules, would have
broken TC43 (it creates an already-finished alarm from 2020-01-01 on purpose),
and still left the cost of dense schedules to the advanced tier.

Two corrections came with it. A year below 100 was read as 1900 plus that year,
so a series from 0050 produced dates in 1950. And an interval in days or weeks
is counted from `startDate` each time rather than stepped: stepping from a date
that never existed (Samoa skipped 30 December 2011) shifted every later
occurrence by a day.

### Still open

- **A series with a count still walks from its start**, bounded by the count
  (at most 1,000). Weekly on one day, from far back, is about 125 ms.
- **R-08 over dense alarms is expensive by design**: two alarms that fire every
  second compare about 324,000 instants each across the 90-day window, around
  5 s a pair. Unrelated to age; whether to bound it further is undecided.
- **Preview applies no tier check**, so any account can preview a schedule it
  could not save.

## Conventions that are easy to get wrong

**Every non-2xx response uses one envelope**, built from `AppError`:
`{ error: { code, message, requestId, fields?, details? } }`. `fields` carries
per-field validation failures; `details` carries structured payloads a 409
needs.

**`details` is serialised to the client.** An internal message — a database
error, a stack, anything naming infrastructure — does not belong there. Carry
it as the error's `cause` and log it.

**Rule A-02 is field-level validation, inline, client *and* server side.** The
sign-in form promised it and did neither until DEF-21; if you add a form,
both halves apply.

**A form may not reveal which addresses have accounts.** An unknown address
and a wrong password answer identically. Client-side validation here checks
emptiness only — anything about whether credentials are *correct* stays on the
server.

**A dialog with no Dialog.Trigger leaves the focus on the page when it
closes,** because a modal Radix dialog gives it back only to its trigger.
Only Delete account opens through one, so every other dialog goes through
`useFocusOnClose` (`src/web/src/hooks/useFocusOnClose.ts`), as ConfirmDialog,
NameDialog, MoveDialog, GroupColorDialog and the search do. With no answer the
focus goes back to what had it, which is right for a plain button. A dialog
opened from a ⋯ menu must answer with that ⋯ button, since the menu item has
gone by then.

**A wall-clock time becomes an instant only through the recurrence engine** —
`resolverFor` in `src/api/src/recurrence/engine.ts`, which applies R-06 and
R-07 itself. Luxon's own conversions (`DateTime.fromObject`, or `fromISO` with
a time and a zone) settle a repeated hour by the zone's offset *at the moment
the code runs*, read from `Date.now()` — so neither R-07 nor the test clock
(T-02) governs them. That is how R-07's tests passed when written in October
and failed from 1 November 2026. A test that touches DST pins "now" with
`vi.setSystemTime`; the engine's suite pins a winter instant on purpose,
because that is when the old behaviour was wrong for Toronto.
