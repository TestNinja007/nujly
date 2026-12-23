import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Occurrence, PreviewRequest } from '../api/types';
import { namesPhrase } from '../lib/overlaps';
import { ringParts } from '../lib/when';

/**
 * The next ten rings, as a day and a time on the alarm's own clock. Used both
 * by the wizard's review step, where the alarm does not exist yet, and by the
 * list's per-row preview.
 *
 * Each is a <time> carrying its UTC instant, so the exact moment is still in
 * the page for anything that reads it; a person reads "Mon, Dec 14  07:00 AM".
 * When the alarm's clock is not this device's, one line under the heading says
 * whose it is, rather than every row.
 */
export function OccurrencePreview({
  request,
  alarmId,
  timeZone,
  heading = 'When it rings next',
  overlaps,
}: {
  request?: PreviewRequest;
  alarmId?: string;
  /** The alarm's zone, when it is not in `request`. */
  timeZone?: string;
  heading?: string;
  /** In the wizard, the rings it would share with other alarms, by instant (R-08). */
  overlaps?: ReadonlyMap<string, readonly string[]>;
}) {
  const preview = useQuery({
    queryKey: ['occurrences', alarmId ?? 'preview', request],
    enabled: Boolean(alarmId) || Boolean(request),
    queryFn: () =>
      alarmId
        ? api.get<{ items: Occurrence[] }>(`/alarms/${alarmId}/occurrences?limit=10`)
        : api.post<{ items: Occurrence[] }>('/alarms/preview', { ...request, limit: 10 }),
  });

  const zone = timeZone ?? request?.timezone;
  const rows = (preview.data?.items ?? []).map((occurrence) => ({
    occurrence,
    parts: ringParts(occurrence.local, { timeZone: zone }),
  }));
  const whose = rows.find((row) => row.parts?.zone)?.parts?.zone;

  return (
    <section
      className="card"
      aria-busy={preview.isLoading}
      aria-labelledby="occurrence-preview-heading"
      data-testid="occurrence-preview-container"
    >
      <h3 id="occurrence-preview-heading" className="card-title">
        {heading}
      </h3>
      {whose ? (
        <p className="field-hint" data-testid="occurrence-preview-zone">
          Times are {whose}.
        </p>
      ) : null}

      {preview.isLoading ? (
        <div className="skeleton-list" data-testid="occurrence-preview-skeleton">
          {[0, 1, 2].map((row) => (
            <div key={row} className="skeleton-row" />
          ))}
        </div>
      ) : preview.isError ? (
        <p className="field-error" data-testid="occurrence-preview-error">
          The schedule is not complete enough to preview yet.
        </p>
      ) : rows.length > 0 ? (
        <ol className="occurrence-list" data-testid="occurrence-list">
          {rows.map(({ occurrence, parts }) => {
            const meets = overlaps?.get(occurrence.utc);
            return (
              <li
                key={occurrence.utc}
                className="occurrence-row"
                data-overlap={meets ? true : undefined}
                data-testid="occurrence-row"
              >
                <time
                  dateTime={occurrence.utc}
                  className="occurrence-when"
                  data-testid="occurrence-local"
                >
                  {parts ? (
                    <>
                      {/* The space is for anything that reads the text; the grid ignores it. */}
                      <span>{parts.day}</span>{' '}
                      <span className="occurrence-time">{parts.time}</span>
                    </>
                  ) : (
                    occurrence.local
                  )}
                </time>
                {meets ? (
                  <>
                    {' '}
                    <span className="occurrence-overlap" data-testid="occurrence-overlap">
                      Overlaps with {namesPhrase(meets)}
                    </span>
                  </>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="empty-state" data-testid="occurrence-preview-empty">
          This schedule has no rings left.
        </p>
      )}
    </section>
  );
}
