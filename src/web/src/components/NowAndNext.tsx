import { useEffect, useId, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { sequenceList, upNextList } from '../api/queries';
import type { Sequence, UpcomingOccurrence } from '../api/types';
import { useNow } from '../hooks/useNow';
import { useSequenceRuns } from '../hooks/useSequenceRuns';
import { runProgress } from '../lib/sequenceRun';
import { countdown, instantParts, untilPhrase } from '../lib/when';
import { DASHBOARD_HEADING_ID } from './DashboardStart';
import { StopIcon } from './icons';

/** Alarms in Up next; the scheduler still has every ring. */
const UP_NEXT_ROWS = 5;

/** The countdown ring's radius, in the 220-unit box it is drawn in. */
const RING_RADIUS = 96;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * Sample C's blue card, for a sequence while it runs: the step under way,
 * the pass as a bar, and a ring counting down to the next thing it says.
 */
function RunningCard({ sequence }: { sequence: Sequence }) {
  const now = useNow(1000);
  const queryClient = useQueryClient();
  const { stop } = useSequenceRuns();
  const headingId = useId();
  const card = useRef<HTMLElement>(null);
  const progress = runProgress(sequence, now);
  const over = !progress;

  // Over by the clock: the server closes a run when it is next read.
  useEffect(() => {
    if (over) void queryClient.invalidateQueries({ queryKey: sequenceList.queryKey });
  }, [over, queryClient]);

  if (!progress) return null;

  const left = progress.nextAt.getTime() - now.getTime();
  const span = progress.nextAt.getTime() - progress.stepStartedAt.getTime();
  const gone = span > 0 ? Math.min(1, Math.max(0, 1 - left / span)) : 1;
  const nextTime = instantParts(progress.nextAt.toISOString(), now)?.time ?? '';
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
        <p className="running-next">
          {progress.next ? `Next: ${progress.next} at ${nextTime}` : `Ends at ${nextTime}`}
        </p>
        <div className="running-actions">
          <button
            type="button"
            className="running-stop"
            aria-label={`Stop ${sequence.name}`}
            // Not disabled while it stops: a disabled button loses the focus.
            aria-disabled={stop.isPending || undefined}
            onClick={() => {
              if (stop.isPending) return;
              stop.mutate(sequence, {
                // The card goes with the run, and Stop with it, so a keyboard
                // user would be left nowhere: the page's heading keeps the place.
                onSuccess: () => {
                  if (card.current?.contains(document.activeElement)) {
                    document.getElementById(DASHBOARD_HEADING_ID)?.focus();
                  }
                },
              });
            }}
            data-testid="running-stop-button"
          >
            <StopIcon size={15} />
            Stop
          </button>
        </div>
      </div>

      {/* The same as the line above it, drawn; a number changing every second is not read out. */}
      <div className="running-ring" aria-hidden="true">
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
          <span className="running-countdown">{countdown(left)}</span>
          <span className="running-until">
            {progress.next ? `until ${progress.next}` : 'until it ends'}
          </span>
        </div>
      </div>
    </section>
  );
}

function UpNext({ items, now }: { items: UpcomingOccurrence[]; now: Date }) {
  const headingId = useId();
  return (
    <section className="up-next" aria-labelledby={headingId} data-testid="up-next">
      <h2 id={headingId} className="up-next-title">
        Up next
      </h2>
      <ol className="up-next-list">
        {items.map((item) => {
          const parts = instantParts(item.utc, now);
          const day = parts && parts.day !== 'today' ? `${parts.day}, ` : '';
          return (
            <li key={`${item.alarmId}:${item.utc}`} className="up-next-row" data-testid="up-next-row">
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
    </section>
  );
}

/**
 * Sample C's Running card and Up next, each only when it has something to
 * show: the card while a sequence runs, and Up next while anything is due in
 * the next day. With neither, nothing at all, not an empty box.
 */
export function NowAndNext() {
  // Polled, so a run started or ended in another tab or by the clock shows here.
  const sequences = useQuery({ ...sequenceList, refetchInterval: 30_000 });
  const upcoming = useQuery({ ...upNextList, refetchInterval: 60_000 });
  const now = useNow(15_000);

  const running = (sequences.data?.items ?? []).filter(
    (sequence) => sequence.activeRun && !sequence.activeRun.endedAt,
  );
  // Each alarm once, at its next ring: one that repeats every few minutes
  // would otherwise be all there is, and its "1 of 18" says it repeats.
  const next: UpcomingOccurrence[] = [];
  for (const item of upcoming.data?.items ?? []) {
    if (next.length === UP_NEXT_ROWS) break;
    if (new Date(item.utc).getTime() <= now.getTime()) continue;
    if (next.some((shown) => shown.alarmId === item.alarmId)) continue;
    next.push(item);
  }

  if (running.length === 0 && next.length === 0) return null;

  return (
    <div className="now-next" data-testid="now-and-next">
      {running.length > 0 ? (
        <div className="now-running">
          {running.map((sequence) => (
            <RunningCard key={sequence.id} sequence={sequence} />
          ))}
        </div>
      ) : null}
      {next.length > 0 ? <UpNext items={next} now={now} /> : null}
    </div>
  );
}
