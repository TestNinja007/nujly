import { useEffect, useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { recentList, sequenceList, upNextList } from '../api/queries';
import type { AlarmRun, LastRun, Sequence } from '../api/types';
import { useAlarmRuns } from '../hooks/useAlarmRuns';
import { useNow } from '../hooks/useNow';
import { useSequenceRuns } from '../hooks/useSequenceRuns';
import { alarmRunProgress } from '../lib/alarmRun';
import { setCardFolded, useFoldedCards, type DashboardCard } from '../lib/folded';
import { endedSegments, runProgress } from '../lib/sequenceRun';
import { upNextRows, type UpNextRows } from '../lib/upNext';
import { agoPhrase, countdown, duration, instantParts, untilPhrase } from '../lib/when';
import { DASHBOARD_HEADING_ID } from './DashboardStart';
import { ChevronDownIcon, PlayIcon, StopIcon } from './icons';

/** The countdown ring's radius, in the 220-unit box it is drawn in. */
const RING_RADIUS = 96;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** More rings than this and the bar is one stretch, not a segment each. */
const MAX_RING_SEGMENTS = 24;

/** What each card's arrow is called, and its test id. */
const CARD_NAMES: Record<DashboardCard, { label: string; testId: string }> = {
  running: { label: 'Running card', testId: 'running' },
  upNext: { label: 'Up next', testId: 'up-next' },
};

/**
 * The same as the card's line above it, drawn; a number changing every second
 * is not read out. A countdown, or a time of day, which takes more room.
 */
function RunRing({
  value,
  caption,
  gone,
  time = false,
}: {
  value: string;
  caption?: string;
  gone: number;
  time?: boolean;
}) {
  return (
    <div className="running-ring" aria-hidden="true" data-time={time || undefined}>
      <svg viewBox="0 0 220 220">
        <circle className="running-ring-track" cx="110" cy="110" r={RING_RADIUS} />
        <circle
          className="running-ring-fill"
          cx="110"
          cy="110"
          r={RING_RADIUS}
          strokeDasharray={`${gone * RING_LENGTH} ${RING_LENGTH}`}
          transform="rotate(-90 110 110)"
        />
      </svg>
      <div className="running-ring-text">
        <span className="running-countdown">{value}</span>
        {caption ? <span className="running-until">{caption}</span> : null}
      </div>
    </div>
  );
}

/**
 * Keeps the keyboard's place when a card goes, by a run ending or starting:
 * whatever had the focus goes with it, so the page's heading takes it.
 * Captured when the card is drawn, and again when it folds or opens, because
 * the card is gone from the page by the time anything else could ask.
 */
function useKeepFocus(card: RefObject<HTMLElement | null>, folded: boolean) {
  useLayoutEffect(() => {
    const node = card.current;
    return () => {
      if (node?.contains(document.activeElement)) {
        document.getElementById(DASHBOARD_HEADING_ID)?.focus();
      }
    };
  }, [card, folded]);
}

/**
 * Stop, which keeps the keyboard's place when the card goes with the run: a
 * pill on the card, and on its bar a small round button, as on a tile.
 */
function StopButton({
  name,
  pending,
  card,
  onStop,
  compact,
}: {
  name: string;
  pending: boolean;
  card: RefObject<HTMLElement | null>;
  onStop: (stopped: () => void) => void;
  compact: boolean;
}) {
  return (
    <button
      type="button"
      className={compact ? 'card-bar-button' : 'running-stop'}
      aria-label={`Stop ${name}`}
      // Not disabled while it stops: a disabled button loses the focus.
      aria-disabled={pending || undefined}
      onClick={() => {
        if (pending) return;
        // The card goes with the run, and Stop with it, so a keyboard user
        // would be left nowhere: the page's heading keeps the place.
        onStop(() => {
          if (card.current?.contains(document.activeElement)) {
            document.getElementById(DASHBOARD_HEADING_ID)?.focus();
          }
        });
      }}
      data-testid="running-stop-button"
    >
      <StopIcon size={compact ? 14 : 15} />
      {compact ? null : 'Stop'}
    </button>
  );
}

/** Start where Stop was, so the run that ended last runs again in one press. */
function PlayAgainButton({
  run,
  sequence,
  compact,
}: {
  run: LastRun;
  sequence: Sequence | undefined;
  compact: boolean;
}) {
  const { play } = useAlarmRuns();
  const { start } = useSequenceRuns();
  // A sequence can be started again only once the list has it.
  const pending = run.kind === 'alarm' ? play.isPending : start.isPending || !sequence;

  return (
    <button
      type="button"
      className={compact ? 'card-bar-button' : 'running-play'}
      aria-label={`Start ${run.name}`}
      // Not disabled while it starts: a disabled button loses the focus.
      aria-disabled={pending || undefined}
      onClick={() => {
        if (pending) return;
        if (run.kind === 'alarm') play.mutate({ id: run.id, name: run.name });
        else if (sequence) start.mutate(sequence);
      }}
      data-testid="running-play-button"
    >
      <PlayIcon size={compact ? 14 : 15} />
      {compact ? null : 'Start'}
    </button>
  );
}

/**
 * The arrow at a card's corner: down to fold the card to a bar, up to open it
 * again. It stays where it is while the card under it changes, so it keeps
 * the focus.
 */
function FoldButton({
  card,
  folded,
  onToggle,
}: {
  card: DashboardCard;
  folded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="card-fold"
      aria-label={CARD_NAMES[card].label}
      aria-expanded={!folded}
      onClick={onToggle}
      data-testid={`${CARD_NAMES[card].testId}-fold-button`}
    >
      <ChevronDownIcon size={20} />
    </button>
  );
}

/**
 * A card folded to one line: what it is, then at the end what to press and
 * how far along it is. The card's arrow sits over its right-hand end.
 */
function CardBar({
  bar,
  tone = 'accent',
  idle = false,
  busy = false,
  label,
  title,
  detail,
  end,
  testId,
  kind,
}: {
  bar?: RefObject<HTMLElement | null>;
  tone?: 'accent' | 'plain';
  idle?: boolean;
  busy?: boolean;
  label?: string;
  title: ReactNode;
  detail?: ReactNode;
  end?: ReactNode;
  testId: string;
  kind?: string;
}) {
  const headingId = useId();
  return (
    <section
      ref={bar}
      className="card-bar"
      data-tone={tone}
      data-state={idle ? 'idle' : undefined}
      aria-labelledby={headingId}
      aria-busy={busy || undefined}
      data-testid={testId}
      data-kind={kind}
    >
      <div className="card-bar-text">
        {label ? (
          <span className="card-bar-label">
            <span className="running-dot" aria-hidden="true" />
            {label}
          </span>
        ) : null}
        <h2 id={headingId} className="card-bar-name">
          {title}
        </h2>
        {detail ? <span className="card-bar-detail">{detail}</span> : null}
      </div>
      {end ? <div className="card-bar-end">{end}</div> : null}
    </section>
  );
}

/**
 * How far into the wait for the next ring or step, against the whole wait, as
 * a player shows a track: "12:03 / 45:00". Read out as the line it stands
 * for, since a number changing every second is not.
 */
function RunTimer({
  since,
  until,
  now,
  said,
}: {
  since: Date;
  until: Date;
  now: Date;
  said: string;
}) {
  const span = Math.max(0, until.getTime() - since.getTime());
  const gone = Math.min(span, Math.max(0, now.getTime() - since.getTime()));
  return (
    <>
      <span className="card-bar-timer" aria-hidden="true" data-testid="running-timer">
        {countdown(Math.floor(gone / 1000) * 1000)} / {countdown(span)}
      </span>
      <span className="visually-hidden">{said}</span>
    </>
  );
}

/**
 * Sample C's blue card, for a sequence while it runs: the step under way,
 * the pass as a bar, and a ring counting down to the next thing it says.
 */
function RunningCard({
  sequence,
  now,
  folded,
}: {
  sequence: Sequence;
  now: Date;
  folded: boolean;
}) {
  const { stop } = useSequenceRuns();
  const headingId = useId();
  const card = useRef<HTMLElement>(null);
  useKeepFocus(card, folded);
  const progress = runProgress(sequence, now);

  if (!progress) return null;

  const nextTime = instantParts(progress.nextAt.toISOString(), now)?.time ?? '';
  const next = progress.next ? `Next: ${progress.next} at ${nextTime}` : `Ends at ${nextTime}`;
  const stopButton = (
    <StopButton
      name={sequence.name}
      pending={stop.isPending}
      card={card}
      compact={folded}
      onStop={(stopped) => stop.mutate(sequence, { onSuccess: stopped })}
    />
  );

  if (folded) {
    return (
      <CardBar
        bar={card}
        label="Running"
        title={sequence.name}
        end={
          <>
            {stopButton}
            <RunTimer
              since={progress.stepStartedAt}
              until={progress.nextAt}
              now={now}
              said={next}
            />
          </>
        }
        testId="running-folded"
        kind="sequence"
      />
    );
  }

  const left = progress.nextAt.getTime() - now.getTime();
  const span = progress.nextAt.getTime() - progress.stepStartedAt.getTime();
  const gone = span > 0 ? Math.min(1, Math.max(0, 1 - left / span)) : 1;
  const endTime = instantParts(progress.endsAt.toISOString(), now)?.time ?? '';

  const where = [
    `step ${progress.stepNumber} of ${progress.stepCount}`,
    sequence.repeatMode === 'count' ? `pass ${progress.pass} of ${progress.passes ?? 1}` : null,
    sequence.repeatMode === 'duration' ? `until ${endTime}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      ref={card}
      className="running-card"
      aria-labelledby={headingId}
      data-testid="running-card"
      data-kind="sequence"
    >
      <div className="running-main">
        <p className="running-label">
          <span className="running-dot" aria-hidden="true" />
          Running
        </p>
        <h2 id={headingId} className="running-name">
          {sequence.name}
        </h2>
        <p className="running-step" data-testid="running-step">
          <strong>{progress.step.label}</strong> · {where}
        </p>
        <ol className="running-bar" aria-hidden="true">
          {progress.segments.map((segment) => (
            <li key={segment.id} style={{ flexGrow: segment.seconds }} data-kind={segment.kind}>
              <span style={{ width: `${segment.done * 100}%` }} />
            </li>
          ))}
        </ol>
        <p className="running-next">{next}</p>
        <div className="running-actions">{stopButton}</div>
      </div>

      <RunRing
        value={countdown(left)}
        gone={gone}
        caption={progress.next ? `until ${progress.next}` : 'until it ends'}
      />
    </section>
  );
}

/** A segment a ring, the first `rung` of them filled; past a couple of dozen, one stretch. */
function ringSegments(count: number, filled: (index: number) => number, stretch: number) {
  return count <= MAX_RING_SEGMENTS
    ? Array.from({ length: count }, (_, index) => ({
        key: String(index),
        grow: 1,
        kind: 'action',
        done: filled(index),
      }))
    : [{ key: 'all', grow: 1, kind: 'action', done: stretch }];
}

/**
 * The same card for an alarm that is playing: which ring is next, the run as
 * a bar, and the ring counting down to it.
 */
function AlarmRunningCard({ run, now, folded }: { run: AlarmRun; now: Date; folded: boolean }) {
  const { stop } = useAlarmRuns();
  const headingId = useId();
  const card = useRef<HTMLElement>(null);
  useKeepFocus(card, folded);
  const progress = alarmRunProgress(run, now);

  if (!progress) return null;

  const alarm = { id: run.alarmId, name: run.alarmName };
  const last = progress.nextIndex === progress.ringCount;
  const nextTime = instantParts(progress.nextAt.toISOString(), now)?.time ?? '';
  const next = last ? `Last ring at ${nextTime}` : `Next ring at ${nextTime}`;
  const stopButton = (
    <StopButton
      name={run.alarmName}
      pending={stop.isPending}
      card={card}
      compact={folded}
      onStop={(stopped) => stop.mutate(alarm, { onSuccess: stopped })}
    />
  );

  if (folded) {
    return (
      <CardBar
        bar={card}
        label="Running"
        title={run.alarmName}
        end={
          <>
            {stopButton}
            <RunTimer since={progress.sinceAt} until={progress.nextAt} now={now} said={next} />
          </>
        }
        testId="running-folded"
        kind="alarm"
      />
    );
  }

  const left = progress.nextAt.getTime() - now.getTime();
  const where = [
    `ring ${progress.nextIndex} of ${progress.ringCount}`,
    run.everySeconds ? `every ${duration(run.everySeconds)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // The next ring's segment fills as it nears; past a couple of dozen, one
  // stretch from the press to the last ring.
  const started = Date.parse(run.startedAt);
  const length = progress.endsAt.getTime() - started;
  const segments = ringSegments(
    progress.ringCount,
    (index) => (index < progress.rung ? 1 : index === progress.rung ? progress.gone : 0),
    length > 0 ? Math.min(1, Math.max(0, (now.getTime() - started) / length)) : 0,
  );

  return (
    <section
      ref={card}
      className="running-card"
      aria-labelledby={headingId}
      data-testid="running-card"
      data-kind="alarm"
    >
      <div className="running-main">
        <p className="running-label">
          <span className="running-dot" aria-hidden="true" />
          Running
        </p>
        <h2 id={headingId} className="running-name">
          {run.alarmName}
        </h2>
        <p className="running-step" data-testid="running-step">
          <strong>{run.folderName ?? 'Not in a group'}</strong> · {where}
        </p>
        <ol className="running-bar" aria-hidden="true">
          {segments.map((segment) => (
            <li key={segment.key} style={{ flexGrow: segment.grow }} data-kind={segment.kind}>
              <span style={{ width: `${segment.done * 100}%` }} />
            </li>
          ))}
        </ol>
        <p className="running-next">{next}</p>
        <div className="running-actions">{stopButton}</div>
      </div>

      <RunRing
        value={countdown(left)}
        gone={progress.gone}
        caption={last ? 'until the last ring' : `until ring ${progress.nextIndex}`}
      />
    </section>
  );
}

/**
 * While nothing runs: the run that ended last, on the same blue card, with
 * play where Stop is, so a routine runs again in one press. Its bar is how
 * far it got, and its ring says when it was over.
 */
function LastRunCard({
  run,
  sequence,
  now,
  folded,
}: {
  run: LastRun;
  /** The sequence it ran, once the list has it: its steps draw the bar. */
  sequence: Sequence | undefined;
  now: Date;
  folded: boolean;
}) {
  const headingId = useId();
  const card = useRef<HTMLElement>(null);
  useKeepFocus(card, folded);

  const stopped = run.endedReason === 'stopped';
  const ended = instantParts(run.endedAt, now);
  const day = ended && ended.day !== 'today' ? ended.day : null;
  const how = stopped ? 'Stopped' : 'Finished';
  const playButton = <PlayAgainButton run={run} sequence={sequence} compact={folded} />;

  if (folded) {
    return (
      <CardBar
        bar={card}
        idle
        label="All quiet"
        title={run.name}
        end={
          <>
            {playButton}
            <span data-testid="running-ended">
              <span className="card-bar-how">{how.toLowerCase()} </span>
              {day ? `${day} ` : ''}
              {ended?.time ?? run.endedAt}
            </span>
          </>
        }
        testId="running-folded"
        kind="last-run"
      />
    );
  }

  const where = run.kind === 'alarm' ? (run.folderName ?? 'Not in a group') : 'Sequence';
  let segments: { key: string; grow: number; kind: string; done: number }[];
  let gone: number;
  let what: string;
  if (run.rings) {
    const { count, rung } = run.rings;
    segments = ringSegments(count, (index) => (index < rung ? 1 : 0), count > 0 ? rung / count : 0);
    gone = count > 0 ? rung / count : 1;
    what = stopped
      ? `rang ${rung} of ${count}`
      : count === 1
        ? 'rang once'
        : `rang ${count} times`;
  } else {
    segments = (sequence ? endedSegments(sequence, run) : []).map((step) => ({
      key: step.id,
      grow: step.seconds,
      kind: step.kind,
      done: step.done,
    }));
    const elapsed = (Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000;
    const length = sequence?.runSeconds ?? 0;
    gone = stopped && length > 0 ? Math.min(1, Math.max(0, elapsed / length)) : 1;
    const steps = sequence?.steps.length ?? 0;
    what = sequence
      ? `${steps} ${steps === 1 ? 'step' : 'steps'} · ${duration(sequence.runSeconds)}`
      : 'a sequence';
  }

  return (
    <section
      ref={card}
      className="running-card"
      data-state="idle"
      aria-labelledby={headingId}
      data-testid="running-card"
      data-kind="last-run"
    >
      <div className="running-main">
        <p className="running-label">
          <span className="running-dot" aria-hidden="true" />
          All quiet
        </p>
        <h2 id={headingId} className="running-name">
          {run.name}
        </h2>
        <p className="running-step" data-testid="running-step">
          <strong>{where}</strong> · {what}
        </p>
        {segments.length > 0 ? (
          <ol className="running-bar" aria-hidden="true">
            {segments.map((segment) => (
              <li key={segment.key} style={{ flexGrow: segment.grow }} data-kind={segment.kind}>
                <span style={{ width: `${segment.done * 100}%` }} />
              </li>
            ))}
          </ol>
        ) : null}
        <p className="running-next" data-testid="running-ended">
          {how} {day ? `${day} ` : ''}at {ended?.time ?? run.endedAt}. Start it again, or pick
          something new.
        </p>
        <div className="running-actions">{playButton}</div>
      </div>

      <RunRing
        value={ended?.time ?? ''}
        time
        gone={gone}
        caption={`${how.toLowerCase()}${day ? ` ${day}` : ''}`}
      />
    </section>
  );
}

/** Before anything has run: the same blue card, saying only that nothing is running. */
function NothingRunCard({ folded }: { folded: boolean }) {
  const headingId = useId();
  const card = useRef<HTMLElement>(null);
  useKeepFocus(card, folded);

  if (folded) {
    return (
      <CardBar
        bar={card}
        idle
        label="All quiet"
        title="Nothing running"
        testId="running-folded"
        kind="none"
      />
    );
  }

  return (
    <section
      ref={card}
      className="running-card"
      data-state="idle"
      aria-labelledby={headingId}
      data-testid="running-card"
      data-kind="none"
    >
      <div className="running-main">
        <p className="running-label">
          <span className="running-dot" aria-hidden="true" />
          All quiet
        </p>
        <h2 id={headingId} className="running-name">
          Nothing running
        </h2>
      </div>

      <RunRing value="0:00" gone={0} />
    </section>
  );
}

function UpNext({ rows, now, pending }: { rows: UpNextRows; now: Date; pending: boolean }) {
  const headingId = useId();
  const earlierId = useId();
  return (
    <section
      className="up-next"
      aria-labelledby={headingId}
      aria-busy={pending || undefined}
      data-testid="up-next"
    >
      <h2 id={headingId} className="up-next-title">
        Up next
      </h2>
      {pending ? null : rows.next.length > 0 ? (
        <ol className="up-next-list">
          {rows.next.map((item) => {
            const parts = instantParts(item.utc, now);
            const day = parts && parts.day !== 'today' ? `${parts.day}, ` : '';
            return (
              <li
                key={`${item.alarmId}:${item.utc}`}
                className="up-next-row"
                data-testid="up-next-row"
              >
                <span className="up-next-time">{parts?.time ?? item.local}</span>
                <span className="up-next-name">
                  {item.alarmName}
                  {item.countInDay > 1 ? (
                    <span className="up-next-count">
                      {' '}
                      · {item.indexInDay} of {item.countInDay}
                    </span>
                  ) : null}
                </span>
                <span className="up-next-meta">
                  {item.folderName ?? 'Not in a group'} · {day}
                  {untilPhrase(new Date(item.utc).getTime() - now.getTime())}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="up-next-empty" data-testid="up-next-empty">
          Nothing due in the next day.
        </p>
      )}
      {!pending && rows.earlier.length > 0 ? (
        <>
          <h3 id={earlierId} className="up-next-earlier-title">
            Earlier
          </h3>
          <ol className="up-next-list up-next-earlier" aria-labelledby={earlierId}>
            {rows.earlier.map((ring) => {
              const parts = instantParts(ring.utc, now);
              const when =
                parts && parts.day !== 'today'
                  ? parts.day
                  : agoPhrase(now.getTime() - Date.parse(ring.utc));
              return (
                <li
                  key={`${ring.alarmId}:${ring.utc}`}
                  className="up-next-row"
                  data-testid="up-next-earlier-row"
                  data-played={ring.played || undefined}
                >
                  <span className="up-next-time">{parts?.time ?? ring.local}</span>
                  <span className="up-next-name">{ring.alarmName}</span>
                  <span className="up-next-meta">
                    {/* "Ran", not "started": the time is the latest ring's, not the start's. */}
                    {ring.folderName ?? 'Not in a group'} · {ring.played ? 'ran ' : ''}
                    {when}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      ) : null}
    </section>
  );
}

/** Up next folded: the next ring, and when. */
function UpNextBar({ rows, now, pending }: { rows: UpNextRows; now: Date; pending: boolean }) {
  const first = pending ? undefined : rows.next[0];
  const parts = first ? instantParts(first.utc, now) : undefined;
  return (
    <CardBar
      tone="plain"
      busy={pending}
      title="Up next"
      detail={pending ? null : (first?.alarmName ?? 'Nothing due in the next day')}
      end={parts ? `${parts.time}${parts.day !== 'today' ? ` ${parts.day}` : ''}` : null}
      testId="up-next-folded"
    />
  );
}

/**
 * Sample C's Running card and Up next, always there, each folding to a bar
 * under its arrow (CLAUDE.md, "The dashboard's two cards"). While nothing
 * runs, the Running card shows the run that ended last; while fewer rings are
 * ahead than Up next has rows, it fills with what rang most recently.
 */
export function NowAndNext({ userId }: { userId: string }) {
  // Polled, so a run started or ended in another tab or by the clock shows here.
  const sequences = useQuery({ ...sequenceList, refetchInterval: 30_000 });
  const upcoming = useQuery({ ...upNextList, refetchInterval: 60_000 });
  const recent = useQuery({ ...recentList, refetchInterval: 60_000 });
  const queryClient = useQueryClient();
  // Every second, so the card changes the moment a run is over; passed down,
  // so a card and the list it is in never disagree about whether it is over.
  const now = useNow(1000);
  const folded = useFoldedCards(userId);

  const runningSequences = (sequences.data?.items ?? []).filter(
    (sequence) => sequence.activeRun && !sequence.activeRun.endedAt,
  );
  const alarmRuns = upcoming.data?.alarmRuns ?? [];
  const running = runningSequences.filter((sequence) => runProgress(sequence, now));
  // Still with a ring to come: one that rang once at the press has nothing
  // to show, though the server keeps its run a moment longer.
  const playing = alarmRuns.filter((run) => alarmRunProgress(run, now));

  // Over by the clock: the server closes a run when it is next read, and
  // the run that ended last is now this one.
  const sequenceOver = running.length < runningSequences.length;
  const alarmOver = playing.length < alarmRuns.length;
  useEffect(() => {
    if (sequenceOver) void queryClient.invalidateQueries({ queryKey: sequenceList.queryKey });
    if (sequenceOver || alarmOver) void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
  }, [sequenceOver, alarmOver, queryClient]);

  const rows = upNextRows(upcoming.data?.items ?? [], recent.data?.rings ?? [], now);
  const lastRun = recent.data?.lastRun ?? null;
  // Both, so what rang does not arrive under what is to come a moment later.
  const upNextPending = upcoming.isPending || recent.isPending;
  const runningFolded = folded.includes('running');
  const upNextFolded = folded.includes('upNext');

  let runningCards: ReactNode;
  if (running.length > 0 || playing.length > 0) {
    // One arrow for the lot: it folds the Running card, however many runs it shows.
    runningCards = (
      <>
        {running.map((sequence) => (
          <RunningCard key={sequence.id} sequence={sequence} now={now} folded={runningFolded} />
        ))}
        {playing.map((run) => (
          <AlarmRunningCard key={run.id} run={run} now={now} folded={runningFolded} />
        ))}
      </>
    );
  } else if (sequences.isPending || upcoming.isPending || recent.isPending) {
    // Holds the card's place while the first answers arrive, so nothing jumps.
    runningCards = (
      <div
        className={runningFolded ? 'card-bar' : 'running-card'}
        data-tone="accent"
        data-kind="loading"
        aria-busy="true"
        data-testid={runningFolded ? 'running-folded' : 'running-card'}
      />
    );
  } else if (lastRun) {
    runningCards = (
      <LastRunCard
        run={lastRun}
        sequence={
          lastRun.kind === 'sequence'
            ? sequences.data?.items.find((sequence) => sequence.id === lastRun.id)
            : undefined
        }
        now={now}
        folded={runningFolded}
      />
    );
  } else {
    runningCards = <NothingRunCard folded={runningFolded} />;
  }

  return (
    <div
      className="now-next"
      data-testid="now-and-next"
      // One card folded: each takes the row. Both: the bars share it.
      data-folded={folded.length === 0 ? undefined : folded.length === 1 ? 'one' : 'both'}
    >
      <div className="now-running" data-folded={runningFolded || undefined}>
        <FoldButton
          card="running"
          folded={runningFolded}
          onToggle={() => setCardFolded(userId, 'running', !runningFolded)}
        />
        {runningCards}
      </div>
      <div className="now-upnext" data-folded={upNextFolded || undefined}>
        <FoldButton
          card="upNext"
          folded={upNextFolded}
          onToggle={() => setCardFolded(userId, 'upNext', !upNextFolded)}
        />
        {upNextFolded ? (
          <UpNextBar rows={rows} now={now} pending={upNextPending} />
        ) : (
          <UpNext rows={rows} now={now} pending={upNextPending} />
        )}
      </div>
    </div>
  );
}
