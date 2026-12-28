import { useRef, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { folderList, upNextList } from '../api/queries';
import {
  describeRule,
  describeWindow,
  type Alarm,
  type AlarmDraft,
  type AlarmList,
  type AlarmSort,
  type Folder,
  type FolderSummary,
  type UiState,
} from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ConflictsPanel } from '../components/ConflictsPanel';
import { PlayIcon, StopIcon } from '../components/icons';
import { MoveDialog } from '../components/MoveDialog';
import { OccurrencePreview } from '../components/OccurrencePreview';
import { useToast } from '../components/Toaster';
import { useAlarmRuns } from '../hooks/useAlarmRuns';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useMoveAlarm } from '../hooks/useMoveAlarm';
import { useNow } from '../hooks/useNow';
import { isPlaying } from '../lib/alarmRun';
import { coverShades } from '../lib/groupColors';
import { nextOrPrevious } from '../lib/nextOrPrevious';
import { clock, instantPhrase, ringPhrase } from '../lib/when';

const SORT_OPTIONS: { value: AlarmSort; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'created', label: 'Created' },
  { value: 'next', label: 'Next ring' },
];

/** "1 alarm", "2 alarms". */
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** A-08: these controls only exist once a folder holds two or more alarms. */
const MULTI_ALARM_THRESHOLD = 2;

/** The URL segment that stands for "no folder at all". */
const UNFILED = 'unfiled';

/** A row's Delete button, where its dialog gives the focus back. */
const rowDeleteButton = (alarmId: string) =>
  document.querySelector<HTMLElement>(
    `[data-testid="alarm-row"][data-alarm-id="${alarmId}"] [data-testid="alarm-delete-button"]`,
  );

/** The page's New alarm, where the focus goes once the last row is deleted. */
const newAlarmLink = () => document.querySelector<HTMLElement>('[data-testid="alarm-create-link"]');

export function AlarmsPage() {
  const { folderId = '' } = useParams();
  // The unfiled bucket is not a folder, so there is nothing to fetch for it
  // and no name to put in the heading but its own.
  const unfiled = folderId === UNFILED;
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<AlarmSort>('name');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [previewFor, setPreviewFor] = useState<Alarm | undefined>();
  const [pendingDelete, setPendingDelete] = useState<Alarm | undefined>();
  /** The alarm whose list of places to move to is open. */
  const [moveFor, setMoveFor] = useState<Alarm | undefined>();
  const [uiStateLoaded, setUiStateLoaded] = useState(false);
  /** The alarms deleted from here. The list holds each until it is read again. */
  const deletedIds = useRef(new Set<string>());

  const debouncedSearch = useDebouncedValue(search);

  const folder = useQuery({
    queryKey: ['folder', folderId],
    queryFn: () => api.get<Folder>(`/folders/${folderId}`),
    enabled: !unfiled,
  });

  const summary = useQuery({
    queryKey: ['folder-summary', folderId],
    queryFn: () => api.get<FolderSummary>(`/folders/${folderId}/summary`),
    enabled: !unfiled,
  });

  const draft = useQuery({
    queryKey: ['alarm-draft'],
    queryFn: () => api.get<{ draft: AlarmDraft | null }>('/me/alarm-draft'),
  });

  // Play, as on the dashboard. Which alarm plays comes from the poll the
  // Running card reads, so a row and the card never disagree.
  const upcoming = useQuery({ ...upNextList, refetchInterval: 60_000 });
  const runs = useAlarmRuns();
  const runOf = new Map((upcoming.data?.alarmRuns ?? []).map((run) => [run.alarmId, run]));
  // Read often while something plays, so play comes back once its last ring has rung.
  const now = useNow(runOf.size > 0 ? 5_000 : 60_000);

  // A-04: the stored sort order is applied once, before the first list request
  // that the user would notice.
  const uiState = useQuery({
    queryKey: ['ui-state'],
    queryFn: () => api.get<UiState>('/me/ui-state'),
  });

  // Applied during render rather than in an effect, so the first list request
  // already carries the stored sort order instead of firing twice.
  if (uiState.isFetched && !uiStateLoaded) {
    setUiStateLoaded(true);
    if (uiState.data?.sort) setSort(uiState.data.sort);
  }

  const saveUiState = useMutation({
    mutationFn: (next: { folderId: string; sort: AlarmSort }) => api.put<UiState>('/me/ui-state', next),
  });

  const listKey = ['alarms', folderId, debouncedSearch, sort] as const;

  const alarms = useQuery({
    queryKey: listKey,
    queryFn: () => {
      const params = unfiled
        ? new URLSearchParams({ unfiled: 'true', sort })
        : new URLSearchParams({ folderId, sort });
      if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
      return api.get<AlarmList>(`/alarms?${params.toString()}`);
    },
    // Keeps the previous rows visible while a new search is in flight, so the
    // table does not fall back to its skeleton on every keystroke.
    placeholderData: (previous) => previous,
  });

  /**
   * A-05: the row flips immediately, then reconciles with the server. On
   * failure the previous list is restored and a toast explains why.
   */
  const toggleEnabled = useMutation({
    mutationFn: (alarm: Alarm) =>
      api.post<Alarm>(`/alarms/${alarm.id}/${alarm.enabled ? 'disable' : 'enable'}`),
    onMutate: async (alarm) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const previous = queryClient.getQueryData<AlarmList>(listKey);

      queryClient.setQueryData<AlarmList>(listKey, (current) =>
        current
          ? {
              ...current,
              items: current.items.map((row) =>
                row.id === alarm.id ? { ...row, enabled: !row.enabled } : row,
              ),
            }
          : current,
      );

      return { previous };
    },
    onError: (error, _alarm, context) => {
      if (context?.previous) queryClient.setQueryData(listKey, context.previous);
      toast.push('error', error instanceof ApiError ? error.message : 'Could not update alarm.');
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<AlarmList>(listKey, (current) =>
        current
          ? { ...current, items: current.items.map((row) => (row.id === updated.id ? updated : row)) }
          : current,
      );
      toast.push('success', `"${updated.name}" ${updated.enabled ? 'enabled' : 'disabled'}.`);
    },
    onSettled: () => {
      // Enabling can create an R-08 collision, with an alarm in any group, so
      // every group's panel and these counts are stale once a toggle lands.
      void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
      void queryClient.invalidateQueries({ queryKey: ['folder', folderId] });
      void queryClient.invalidateQueries({ queryKey: ['folder-summary', folderId] });
    },
  });

  const bulkToggle = useMutation({
    mutationFn: (enabled: boolean) =>
      api.post<AlarmList>('/alarms/bulk-enable', { ids: [...selected], enabled }),
    onSuccess: async (_result, enabled) => {
      const count = selected.size;
      setSelected(new Set());
      await queryClient.invalidateQueries({ queryKey: ['alarms', folderId] });
      await queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
      await queryClient.invalidateQueries({ queryKey: ['folder-summary', folderId] });
      toast.push('success', `${count} alarm${count === 1 ? '' : 's'} ${enabled ? 'enabled' : 'disabled'}.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not update alarms.');
    },
  });

  const deleteAlarm = useMutation({
    mutationFn: (alarm: Alarm) => api.delete<void>(`/alarms/${alarm.id}`),
    onSuccess: async (_result, alarm) => {
      deletedIds.current.add(alarm.id);
      setPendingDelete(undefined);
      await queryClient.invalidateQueries({ queryKey: ['alarms', folderId] });
      await queryClient.invalidateQueries({ queryKey: ['conflicts'] });
      void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
      await queryClient.invalidateQueries({ queryKey: ['folder', folderId] });
      await queryClient.invalidateQueries({ queryKey: ['folder-summary', folderId] });
      toast.push('success', `"${alarm.name}" deleted.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not delete alarm.');
    },
  });

  // Every group, for Move to list where an alarm can go.
  const groups = useQuery(folderList);
  const move = useMoveAlarm(groups.data?.items ?? []);

  const rows = alarms.data?.items ?? [];
  const alarmCount = folder.data?.alarmCount ?? 0;
  const showMultiAlarmTools = alarmCount >= MULTI_ALARM_THRESHOLD;
  const resumableDraft = draft.data?.draft;

  function onSortChange(next: AlarmSort) {
    setSort(next);
    saveUiState.mutate({ folderId, sort: next });
  }

  function toggleSelection(alarmId: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(alarmId)) next.delete(alarmId);
      else next.add(alarmId);
      return next;
    });
  }

  return (
    <main className="page" data-testid="alarms-page">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link to="/folders" data-testid="folders-back-link">
          Dashboard
        </Link>
        <span aria-hidden="true"> / </span>
        <span data-testid="alarms-folder-name">
          {unfiled ? 'Not in a group' : (folder.data?.name ?? '…')}
        </span>
      </nav>

      {/* A group's page takes its colour, as its cover on the dashboard does. */}
      <header
        className={folder.data && !unfiled ? 'page-header group-page-header' : 'page-header'}
        style={groupShades(folder.data && !unfiled ? folder.data.color : undefined)}
        data-testid="alarms-page-header"
      >
        {/* Focusable from code, for where the focus goes once a row has moved away. */}
        <h1 className="page-title" id="alarms-page-title" tabIndex={-1}>
          {unfiled ? 'Not in a group' : (folder.data?.name ?? 'Alarms')}
        </h1>
        <Link
          className="button button-primary"
          to={`/folders/${folderId}/alarms/new`}
          data-testid="alarm-create-link"
        >
          New alarm
        </Link>
      </header>

      {resumableDraft ? (
        <p className="alert alert-info" data-testid="draft-resume-banner">
          You have an unfinished alarm, last edited{' '}
          {instantPhrase(resumableDraft.updatedAt, { sayToday: true })}.{' '}
          <Link to={`/folders/${folderId}/alarms/new`} data-testid="draft-resume-link">
            Resume it
          </Link>
          .
        </p>
      ) : null}

      {/* The summary is a folder endpoint; the unfiled bucket is not a folder. */}
      {unfiled ? null : (
      <section className="summary-strip" data-testid="folder-summary">
        <span data-testid="summary-alarm-count">{plural(summary.data?.alarmCount ?? 0, 'alarm')}</span>
        <span data-testid="summary-enabled-count">{summary.data?.enabledCount ?? 0} enabled</span>
        <span data-testid="summary-next-7-days">
          {plural(summary.data?.occurrencesNext7Days ?? 0, 'ring')} in the next 7 days
        </span>
        <span data-testid="summary-next-occurrence">
          Next:{' '}
          {summary.data?.nextOccurrence
            ? ringPhrase(summary.data.nextOccurrence.local)
            : 'nothing due'}
        </span>
      </section>
      )}

      <div className="toolbar" data-testid="alarm-toolbar">
        <div className="field">
          <label htmlFor="alarm-search">Search by name</label>
          <input
            id="alarm-search"
            type="search"
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter alarms"
            data-testid="alarm-search-input"
          />
        </div>

        <div className="field">
          <label htmlFor="alarm-sort">Sort by</label>
          <select
            id="alarm-sort"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as AlarmSort)}
            data-testid="alarm-sort-select"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {showMultiAlarmTools ? (
        <div className="bulk-bar" data-testid="bulk-actions-container">
          <span data-testid="bulk-selection-count">{selected.size} selected</span>
          <button
            type="button"
            className="button"
            disabled={selected.size === 0 || bulkToggle.isPending}
            onClick={() => bulkToggle.mutate(true)}
            data-testid="bulk-enable-button"
          >
            Enable selected
          </button>
          <button
            type="button"
            className="button"
            disabled={selected.size === 0 || bulkToggle.isPending}
            onClick={() => bulkToggle.mutate(false)}
            data-testid="bulk-disable-button"
          >
            Disable selected
          </button>
        </div>
      ) : null}

      <section
        className="card"
        aria-busy={alarms.isLoading}
        aria-labelledby="alarm-list-heading"
        data-testid="alarm-list-container"
      >
        <h2 id="alarm-list-heading" className="card-title">
          Alarms{' '}
          <span className="count-badge" data-testid="alarm-total">
            {alarms.data?.total ?? 0}
          </span>
        </h2>

        {alarms.isLoading ? (
          <div className="skeleton-list" data-testid="alarm-list-skeleton">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="skeleton-row" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="empty-state" data-testid="alarm-list-empty">
            {debouncedSearch.trim()
              ? `No alarms match "${debouncedSearch.trim()}".`
              : unfiled
                ? 'No alarms outside a group. They are listed on the groups page.'
                : 'This group has no alarms yet.'}
          </p>
        ) : (
          <table className="table" data-testid="alarm-table">
            <caption className="visually-hidden">
              {unfiled ? 'Alarms in no group' : `Alarms in ${folder.data?.name ?? 'this group'}`}
            </caption>
            <thead>
              <tr>
                {showMultiAlarmTools ? <th scope="col">Select</th> : null}
                <th scope="col">Name</th>
                <th scope="col">Time</th>
                <th scope="col">Time zone</th>
                <th scope="col">Repeats</th>
                <th scope="col">Enabled</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((alarm) => (
                <tr key={alarm.id} data-testid="alarm-row" data-alarm-id={alarm.id}>
                  {showMultiAlarmTools ? (
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(alarm.id)}
                        onChange={() => toggleSelection(alarm.id)}
                        aria-label={`Select ${alarm.name}`}
                        data-testid="alarm-select-checkbox"
                      />
                    </td>
                  ) : null}
                  <th scope="row" data-testid="alarm-name-cell">
                    {alarm.name}
                  </th>
                  <td data-testid="alarm-time-cell">{clock(alarm.timeOfDay)}</td>
                  <td data-testid="alarm-timezone-cell">{alarm.timezone}</td>
                  <td data-testid="alarm-rule-cell">
                    {describeRule(alarm.rule)}
                    {describeWindow(alarm) ? (
                      <span className="rule-window" data-testid="alarm-window-cell">
                        {describeWindow(alarm)}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alarm.enabled}
                      className={`toggle ${alarm.enabled ? 'toggle-on' : 'toggle-off'}`}
                      onClick={() => toggleEnabled.mutate(alarm)}
                      aria-label={`${alarm.enabled ? 'Disable' : 'Enable'} ${alarm.name}`}
                      data-testid="alarm-enabled-toggle"
                    >
                      {alarm.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                  <td className="row-actions">
                    <RowPlay
                      alarm={alarm}
                      playing={isPlaying(runOf.get(alarm.id), now)}
                      starting={
                        (runs.play.isPending && runs.play.variables?.id === alarm.id) ||
                        (runs.stop.isPending && runs.stop.variables?.id === alarm.id)
                      }
                      onPlay={(played) => runs.play.mutate(played)}
                      onStop={(stopped) => runs.stop.mutate(stopped)}
                    />
                    <button
                      type="button"
                      className="button"
                      onClick={() => setPreviewFor(alarm)}
                      aria-label={`Preview when ${alarm.name} rings`}
                      data-testid="alarm-preview-button"
                    >
                      Preview
                    </button>
                    <Link
                      className="button"
                      to={`/alarms/${alarm.id}/edit`}
                      aria-label={`Edit ${alarm.name}`}
                      data-testid="alarm-edit-link"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setMoveFor(alarm)}
                      aria-label={`Move ${alarm.name}`}
                      data-testid="alarm-move-button"
                    >
                      Move
                    </button>
                    <button
                      type="button"
                      className="button button-danger"
                      onClick={() => setPendingDelete(alarm)}
                      aria-label={`Delete ${alarm.name}`}
                      data-testid="alarm-delete-button"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {previewFor ? (
        <OccurrencePreview
          alarmId={previewFor.id}
          timeZone={previewFor.timezone}
          heading={`When ${previewFor.name} rings next`}
        />
      ) : null}

      {/*
        The panel reports collisions that already exist in a folder. The
        unfiled bucket still refuses a colliding write, which is the half
        that keeps the data right.
      */}
      {showMultiAlarmTools && !unfiled ? <ConflictsPanel folderId={folderId} /> : null}

      <ConfirmDialog
        open={pendingDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(undefined);
        }}
        title="Delete alarm"
        description={pendingDelete ? `Delete "${pendingDelete.name}"? This cannot be undone.` : ''}
        confirmLabel="Delete alarm"
        busy={deleteAlarm.isPending}
        onConfirm={() => {
          if (pendingDelete) deleteAlarm.mutate(pendingDelete);
        }}
        // Backing out goes back to the row's Delete button. A deleted alarm
        // takes its row along, so the next row's has it, or the one before's.
        focusOnClose={(deleted) => {
          if (!pendingDelete) return undefined;
          if (!deleted) return rowDeleteButton(pendingDelete.id);
          return (
            nextOrPrevious(rows, pendingDelete.id, deletedIds.current, rowDeleteButton) ??
            newAlarmLink()
          );
        }}
        testId="alarm-delete-dialog"
      />

      <MoveDialog
        alarm={moveFor}
        groups={groups.data?.items ?? []}
        onOpenChange={(open) => {
          if (!open) setMoveFor(undefined);
        }}
        onMove={(to) => {
          if (moveFor) {
            const moved = moveFor.id;
            move.mutate({ alarm: moveFor, folderId: to });
            // It leaves this page, so it leaves what is selected on it too.
            setSelected((current) => new Set([...current].filter((id) => id !== moved)));
          }
          setMoveFor(undefined);
        }}
        // Back to the row's Move, or, as the row leaves with a moved alarm, to
        // the page's heading.
        focusOnClose={(alarm, movedTo) =>
          movedTo === undefined
            ? document.querySelector<HTMLElement>(
                `[data-alarm-id="${alarm.id}"] [data-testid="alarm-move-button"]`,
              )
            : document.getElementById('alarms-page-title')
        }
      />
    </main>
  );
}

interface RowPlayProps {
  alarm: Alarm;
  playing: boolean;
  /** A press is on its way to the server. */
  starting: boolean;
  onPlay: (alarm: Alarm) => void;
  onStop: (alarm: Alarm) => void;
}

/**
 * Play, an alarm's one quick action, as a tile's play button is on the
 * dashboard, here with its word: it starts the alarm as if now were its start
 * time, and is Stop while it plays. The alarms in a group lost their tiles
 * when the dashboard gave each group a cover, so their page carries it
 * (decided 25 December 2026).
 */
function RowPlay({ alarm, playing, starting, onPlay, onStop }: RowPlayProps) {
  return (
    <button
      type="button"
      className={`button row-play-button${playing ? '' : ' button-primary'}`}
      aria-label={`${playing ? 'Stop' : 'Play'} ${alarm.name}`}
      // Not disabled while it goes: a disabled button loses the focus.
      aria-disabled={starting || undefined}
      data-playing={playing || undefined}
      onClick={() => {
        if (starting) return;
        if (playing) onStop(alarm);
        else onPlay(alarm);
      }}
      data-testid={playing ? 'alarm-stop-button' : 'alarm-play-button'}
    >
      {playing ? <StopIcon size={12} /> : <PlayIcon size={12} />}
      {playing ? 'Stop' : 'Play'}
    </button>
  );
}

/** The CSS a group's colour sets on its page's header, or none. */
function groupShades(color: string | undefined): CSSProperties | undefined {
  if (!color) return undefined;
  const { tint, ink } = coverShades(color);
  return { '--cover-tint': tint, '--cover-ink': ink } as CSSProperties;
}
