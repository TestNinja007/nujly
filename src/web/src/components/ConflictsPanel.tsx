import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { ConflictPair } from '../api/types';
import { instantPhrase } from '../lib/when';

/**
 * R-08 collisions involving a folder's alarms. R-08 covers all of a person's
 * alarms, so the other alarm in a pair may be in another group, or in none,
 * and is then named with where it is.
 *
 * A-08: the caller only renders this once the folder holds two or more alarms.
 *
 * The list is usually empty. R-08 refuses to create or update an alarm into a
 * collision, so the only way to reach this state is to enable an alarm that was
 * created while disabled — see the README section on conflicts.
 */
export function ConflictsPanel({ folderId }: { folderId: string }) {
  const conflicts = useQuery({
    queryKey: ['conflicts', folderId],
    queryFn: () => api.get<{ items: ConflictPair[]; windowDays: number }>(`/folders/${folderId}/conflicts`),
  });

  const items = conflicts.data?.items ?? [];

  return (
    <section
      className="card"
      aria-busy={conflicts.isLoading}
      aria-labelledby="conflicts-panel-heading"
      data-testid="conflicts-panel-container"
    >
      <h2 id="conflicts-panel-heading" className="card-title">
        Conflicts
        <span className="count-badge" data-testid="conflicts-count">
          {items.length}
        </span>
      </h2>

      {conflicts.isLoading ? (
        <div className="skeleton-list" data-testid="conflicts-panel-skeleton">
          <div className="skeleton-row" />
        </div>
      ) : items.length === 0 ? (
        <p className="empty-state" data-testid="conflicts-panel-empty">
          No enabled alarm in this group shares an instant with another of your enabled
          alarms in the next {conflicts.data?.windowDays ?? 90} days.
        </p>
      ) : (
        <ul className="conflict-list" data-testid="conflicts-list">
          {items.map((pair) => (
            <li
              key={`${pair.alarmAId}-${pair.alarmBId}`}
              className="conflict-row"
              data-testid="conflict-row"
              data-alarm-a-id={pair.alarmAId}
              data-alarm-b-id={pair.alarmBId}
            >
              <span data-testid="conflict-names">
                <strong>{pair.alarmAName}</strong> and <strong>{pair.alarmBName}</strong>
                {pair.alarmBFolderId === folderId
                  ? null
                  : ` (${pair.alarmBFolderName ?? 'not in a group'})`}
              </span>
              <span className="conflict-detail" data-testid="conflict-first-utc">
                first {instantPhrase(pair.firstUtc, { sayToday: true })}
              </span>
              <span className="conflict-detail" data-testid="conflict-count">
                {pair.collisionCount} collision{pair.collisionCount === 1 ? '' : 's'} in the window
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
