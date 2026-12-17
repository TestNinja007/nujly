import type { Alarm } from '../api/types';
import { useNow } from '../hooks/useNow';
import { dateline } from '../lib/when';
import { QuickSearch } from './QuickSearch';

/** The dashboard's heading, where the focus goes when what held it is gone. */
export const DASHBOARD_HEADING_ID = 'dash-start-title';

/**
 * Sample D's start: the day and the time, the question, and the box that
 * starts, finds or makes. It scrolls away with the page rather than shrinking
 * as it goes, and the top bar then offers the same search.
 */
export function DashboardStart({ alarms }: { alarms?: readonly Alarm[] }) {
  // On the minute, since the time it shows is to the minute.
  const now = useNow(60_000);

  return (
    <section className="dash-start" aria-labelledby={DASHBOARD_HEADING_ID}>
      <p className="dash-date" data-testid="dashboard-dateline">
        <time dateTime={now.toISOString()}>{dateline(now)}</time>
      </p>
      <h1 id={DASHBOARD_HEADING_ID} className="dash-title" tabIndex={-1}>
        What's on your mind?
      </h1>
      <QuickSearch variant="hero" alarms={alarms} />
    </section>
  );
}
