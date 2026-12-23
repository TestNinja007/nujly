import { Fragment, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { ConflictCheckRequest, ScheduleConflict } from '../api/types';
import { describeOverlap, namesPhrase, whenPhrase } from '../lib/overlaps';

/** How long the schedule must stay as it is before it is checked: one pause in typing. */
const SETTLE_MS = 300;

/** A value once it has stopped changing, compared by what it holds. */
function useSettled<T>(value: T): T {
  const key = JSON.stringify(value);
  const [settled, setSettled] = useState(key);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(key), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [key]);
  return useMemo(() => JSON.parse(settled) as T, [settled]);
}

/**
 * R-08 for a schedule not yet saved: the alarms it would ring at the same
 * moment as, and where. Asked again once the schedule settles after a change;
 * the last answer stays on screen until the next arrives.
 */
export function useOverlaps(request: ConflictCheckRequest, enabled: boolean) {
  const settled = useSettled(request);
  return useQuery({
    queryKey: ['overlaps', settled],
    enabled,
    queryFn: () =>
      api.post<{ items: ScheduleConflict[]; windowDays: number }>('/alarms/conflicts', settled),
    placeholderData: keepPreviousData,
  });
}

/** "05:45 PM and 05:55 PM", each time in bold, or four of them "and more". */
function Times({ times, more }: { times: string[]; more: boolean }) {
  return (
    <>
      {times.map((time, index) => (
        <Fragment key={time}>
          {index === 0 ? null : index === times.length - 1 && !more ? ' and ' : ', '}
          <b className="overlap-time">{time}</b>
        </Fragment>
      ))}
      {more ? ' and more' : null}
    </>
  );
}

/**
 * Where the alarm being set would ring at the same moment as another, shown
 * while its schedule is set, so that a refusal at Create is never the first
 * the person hears of it. nudgely is for getting on with one thing at a time,
 * so no two alarms in a group ring at once (R-08), and the alarms in no group
 * count as one group.
 *
 * Screen readers hear when the alarms it meets change, from a line kept for
 * them, rather than the whole notice again each time a count moves.
 */
export function OverlapNotice({
  conflicts,
  windowDays,
  timeZone,
  folderId,
  groupName,
  isOff,
}: {
  conflicts: readonly ScheduleConflict[];
  windowDays: number;
  /** The alarm's zone: the times are on its clock. */
  timeZone: string;
  folderId: string;
  groupName: string | undefined;
  /** An alarm being edited while it is off, which R-08 lets be saved. */
  isOff: boolean;
}) {
  const overlaps = conflicts.map((conflict) => describeOverlap(conflict, { timeZone }));
  const others = overlaps.length === 1 ? 'another alarm' : `${overlaps.length} other alarms`;
  const where = folderId ? `in ${groupName ?? 'this group'}` : 'outside a group';

  return (
    <>
      <p className="visually-hidden" role="status" data-testid="wizard-overlap-status">
        {overlaps.length > 0
          ? `Rings at the same moment as ${namesPhrase(overlaps.map((overlap) => overlap.name))}.`
          : ''}
      </p>
      {overlaps.length > 0 ? (
        <section
          className="overlap-notice"
          aria-labelledby="overlap-notice-title"
          data-testid="wizard-overlap-notice"
        >
          <h2 id="overlap-notice-title" className="overlap-title">
            Rings at the same moment as {others}
          </h2>
          <ul className="overlap-list">
            {overlaps.map((overlap) => (
              <li
                key={overlap.alarmId}
                data-testid="wizard-overlap"
                data-alarm-id={overlap.alarmId}
              >
                <strong>{overlap.name}</strong> at{' '}
                <Times times={overlap.times} more={overlap.more} />
                {whenPhrase(overlap, windowDays)}
              </li>
            ))}
          </ul>
          {/* Not "or put it in another group": that would only move the overlap. */}
          <p className="overlap-why">
            {isOff ? 'It is off, so it can still be saved. ' : ''}
            No two alarms {where} ring at once, so nothing interrupts what you are doing. Change
            its time or how often it repeats.
          </p>
        </section>
      ) : null}
    </>
  );
}
