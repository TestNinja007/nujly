import { useState, type DragEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { upNextList } from '../api/queries';
import { alarmMoveBody, type Alarm, type AlarmList, type Folder } from '../api/types';
import {
  ALARM_DRAG_TYPE,
  AlarmTile,
  GROUPED_TILE_IDS,
  LOOSE_TILE_IDS,
  type TileTestIds,
} from '../components/AlarmTile';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NameDialog } from '../components/NameDialog';
import { RowMenu, type RowMenuItem } from '../components/RowMenu';
import { useToast } from '../components/Toaster';
import { DashboardStart } from '../components/DashboardStart';
import { ChevronDownIcon } from '../components/icons';
import { NowAndNext } from '../components/NowAndNext';
import { useAlarmRuns } from '../hooks/useAlarmRuns';
import { useNow } from '../hooks/useNow';
import { isPlaying } from '../lib/alarmRun';
import { setGroupFolded, useFoldedGroups } from '../lib/folded';
import { nextOrPrevious } from '../lib/nextOrPrevious';

/** Every alarm on the board, across all the groups and none. */
const BOARD_KEY = ['alarms', 'board'] as const;

/**
 * Every alarm, a page at a time. The list endpoint stops at 100 a page, and
 * the board is where alarms are moved between groups, so it has to show all
 * of them, not the first page.
 */
async function fetchEveryAlarm(): Promise<Alarm[]> {
  const items: Alarm[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const list = await api.get<AlarmList>(`/alarms?sort=name&pageSize=100&page=${page}`);
    items.push(...list.items);
    if (list.items.length === 0 || items.length >= list.total) break;
  }
  return items;
}

/** A section's key for the drop highlight: a group's id, or none. */
const sectionKey = (folderId: string | null) => folderId ?? 'none';

/** A group's ⋯ button, where the dialogs opened from its menu give the focus back. */
const groupMenuButton = (folderId: string) =>
  document.querySelector<HTMLElement>(
    `[data-testid="folder-row"][data-folder-id="${folderId}"] [data-testid="folder-actions-button"]`,
  );

/** An alarm tile's ⋯ button, likewise. */
const tileMenuButton = (alarmId: string) =>
  document.querySelector<HTMLElement>(
    `[data-alarm-id="${alarmId}"] [data-testid="alarm-tile-actions-button"]`,
  );

/** New group, where the focus goes after a delete when nothing nearer is left. */
const newGroupButton = () =>
  document.querySelector<HTMLElement>('[data-testid="folder-create-open-button"]');

export function FoldersPage({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Folder | undefined>();
  const [renamed, setRenamed] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Folder | undefined>();
  const [pendingAlarmDelete, setPendingAlarmDelete] = useState<Alarm | undefined>();
  /** The alarm being dragged, and the section it is over. */
  const [dragged, setDragged] = useState<Alarm | undefined>();
  const [dropTarget, setDropTarget] = useState<string | undefined>();

  const folders = useQuery({
    queryKey: ['folders'],
    queryFn: () => api.get<{ items: Folder[] }>('/folders'),
  });

  /*
   * Every alarm, grouped or not, so each can sit on the board as a tile.
   *
   * The ones in no group head the board rather than hiding in a box called
   * Unfiled (R-20): an alarm made in the moment belongs at the top level until
   * its owner decides otherwise.
   */
  const board = useQuery({ queryKey: BOARD_KEY, queryFn: fetchEveryAlarm });
  // What is playing, from the poll the Running card reads, so a tile's play
  // turns to stop and back with the card.
  const upcoming = useQuery({ ...upNextList, refetchInterval: 60_000 });
  const runs = useAlarmRuns();
  const runOf = new Map((upcoming.data?.alarmRuns ?? []).map((run) => [run.alarmId, run]));
  // Read often while something plays, so play comes back once its last ring has rung.
  const now = useNow(runOf.size > 0 ? 5_000 : 60_000);

  const groups = folders.data?.items ?? [];
  const foldedGroups = useFoldedGroups(userId);
  const groupNameById = new Map(groups.map((item) => [item.id, item.name]));
  const alarms = board.data ?? [];
  const inSection = (folderId: string | null) =>
    alarms.filter((alarm) => alarm.folderId === folderId);

  /** After any change to an alarm: the board, the counts, and what fires next. */
  async function refreshAfterAlarmChange() {
    await queryClient.invalidateQueries({ queryKey: ['alarms'] });
    void queryClient.invalidateQueries({ queryKey: ['folders'] });
    void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
    void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
  }

  const createFolder = useMutation({
    mutationFn: (folderName: string) => api.post<Folder>('/folders', { name: folderName }),
    onSuccess: async (folder) => {
      setName('');
      setCreating(false);
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      toast.push('success', `Group "${folder.name}" created.`);
    },
  });

  const renameFolder = useMutation({
    mutationFn: (next: { id: string; name: string }) =>
      api.patch<Folder>(`/folders/${next.id}`, { name: next.name }),
    onSuccess: async (folder) => {
      setRenaming(undefined);
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      // The group's name is printed beside every search result.
      void queryClient.invalidateQueries({ queryKey: ['alarms'] });
      toast.push('success', `Renamed to "${folder.name}".`);
    },
  });

  const deleteFolder = useMutation({
    // R-10: the confirmation flag is part of the request, not a UI-only concept.
    mutationFn: (folder: Folder) => api.delete<void>(`/folders/${folder.id}?confirm=true`),
    onSuccess: async (_result, folder) => {
      setPendingDelete(undefined);
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      await queryClient.invalidateQueries({ queryKey: ['alarms'] });
      // Its alarms went with it, so the scheduler must stop expecting them.
      void queryClient.invalidateQueries({ queryKey: ['upcoming'] });
      toast.push('success', `Group "${folder.name}" deleted.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not delete group.');
    },
  });

  /**
   * Moves an alarm into a group, or out of one (R-33).
   *
   * The tile moves the moment it is dropped and goes back if the server
   * refuses - a name already taken in that group (R-09) or among the alarms
   * in no group (R-21) - with the server's own words, which name the clash.
   */
  const move = useMutation({
    mutationFn: ({ alarm, folderId }: { alarm: Alarm; folderId: string | null }) =>
      api.put<Alarm>(`/alarms/${alarm.id}`, alarmMoveBody(alarm, folderId)),
    onMutate: async ({ alarm, folderId }) => {
      await queryClient.cancelQueries({ queryKey: BOARD_KEY });
      const previous = queryClient.getQueryData<Alarm[]>(BOARD_KEY);
      queryClient.setQueryData<Alarm[]>(BOARD_KEY, (items) =>
        items?.map((item) => (item.id === alarm.id ? { ...item, folderId } : item)),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(BOARD_KEY, context.previous);
      toast.push('error', error instanceof ApiError ? error.message : 'Could not move the alarm.');
    },
    onSuccess: (_saved, { alarm, folderId }) => {
      toast.push(
        'success',
        folderId
          ? `"${alarm.name}" moved to ${groupNameById.get(folderId) ?? 'its new group'}.`
          : `"${alarm.name}" is no longer in a group.`,
      );
    },
    onSettled: () => refreshAfterAlarmChange(),
  });

  const toggle = useMutation({
    mutationFn: (alarm: Alarm) =>
      api.post<Alarm>(`/alarms/${alarm.id}/${alarm.enabled ? 'disable' : 'enable'}`),
    onSuccess: (_saved, alarm) => {
      toast.push('success', `"${alarm.name}" turned ${alarm.enabled ? 'off' : 'on'}.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not change the alarm.');
    },
    onSettled: () => refreshAfterAlarmChange(),
  });

  const deleteAlarm = useMutation({
    mutationFn: (alarm: Alarm) => api.delete<void>(`/alarms/${alarm.id}`),
    onSuccess: (_result, alarm) => {
      setPendingAlarmDelete(undefined);
      toast.push('success', `"${alarm.name}" deleted.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not delete the alarm.');
    },
    onSettled: () => refreshAfterAlarmChange(),
  });

  const createError = createFolder.error instanceof ApiError ? createFolder.error : undefined;
  const nameError = createError?.fieldError('name') ?? createError?.message;

  const renameError = renameFolder.error instanceof ApiError ? renameFolder.error : undefined;
  const renameNameError = renameError?.fieldError('name') ?? renameError?.message;

  /** Opens on the name it already has, so a small correction stays small. */
  function openRename(folder: Folder) {
    setRenaming(folder);
    setRenamed(folder.name);
    renameFolder.reset();
  }

  /** Opens clean: a name abandoned last time is not an answer to this time. */
  function openCreate(open: boolean) {
    setCreating(open);
    if (open) {
      setName('');
      createFolder.reset();
    }
  }

  /**
   * Everything a drag does, offered as menu items too: dragging needs a mouse,
   * and a keyboard or a phone needs the same moves another way.
   */
  function tileMenu(alarm: Alarm): RowMenuItem[] {
    const moves: RowMenuItem[] = groups
      .filter((group) => group.id !== alarm.folderId)
      .map((group) => ({
        label: `Move to ${group.name}`,
        onSelect: () => move.mutate({ alarm, folderId: group.id }),
        testId: 'alarm-tile-move-button',
      }));
    if (alarm.folderId) {
      moves.push({
        label: 'Take out of its group',
        onSelect: () => move.mutate({ alarm, folderId: null }),
        testId: 'alarm-tile-ungroup-button',
      });
    }
    return [
      {
        label: 'Edit',
        onSelect: () => void navigate(`/alarms/${alarm.id}/edit`),
        testId: 'alarm-tile-edit-button',
      },
      {
        label: alarm.enabled ? 'Turn off' : 'Turn on',
        onSelect: () => toggle.mutate(alarm),
        testId: 'alarm-tile-toggle-button',
      },
      ...moves,
      {
        label: 'Delete',
        danger: true,
        onSelect: () => setPendingAlarmDelete(alarm),
        testId: 'alarm-tile-delete-button',
      },
    ];
  }

  function endDrag() {
    setDragged(undefined);
    setDropTarget(undefined);
  }

  /** What makes a section a place to drop a tile: any section but its own. */
  function dropZone(folderId: string | null) {
    const key = sectionKey(folderId);
    const accepts = dragged !== undefined && dragged.folderId !== folderId;
    return {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!accepts) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        if (dropTarget !== key) setDropTarget(key);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        // Moving onto a tile inside the section is not leaving it.
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setDropTarget((current) => (current === key ? undefined : current));
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        event.preventDefault();
        setDropTarget(undefined);
        const alarm = alarms.find((item) => item.id === event.dataTransfer.getData(ALARM_DRAG_TYPE));
        if (alarm && alarm.folderId !== folderId) move.mutate({ alarm, folderId });
      },
      'data-drop-target': dropTarget === key ? 'true' : undefined,
    };
  }

  function tiles(list: Alarm[], ids: TileTestIds, listTestId?: string) {
    return (
      <ul className="tile-grid" data-testid={listTestId}>
        {list.map((alarm) => (
          <AlarmTile
            key={alarm.id}
            alarm={alarm}
            ids={ids}
            dragging={dragged?.id === alarm.id}
            moving={move.isPending && move.variables?.alarm.id === alarm.id}
            menuItems={tileMenu(alarm)}
            onDragStart={setDragged}
            onDragEnd={endDrag}
            playing={isPlaying(runOf.get(alarm.id), now)}
            starting={
              (runs.play.isPending && runs.play.variables?.id === alarm.id) ||
              (runs.stop.isPending && runs.stop.variables?.id === alarm.id)
            }
            onPlay={(played) => runs.play.mutate(played)}
            onStop={(stopped) => runs.stop.mutate(stopped)}
          />
        ))}
      </ul>
    );
  }

  const loading = folders.isLoading || board.isLoading;
  const looseAlarms = inSection(null);

  return (
    <main className="page page-wide" data-testid="folders-page">
      <DashboardStart alarms={board.data} />

      <NowAndNext userId={userId} />

      <section
        className="card"
        aria-busy={loading}
        aria-labelledby="folder-list-heading"
        data-testid="folder-list-container"
      >
        <div className="card-heading">
          <h2 id="folder-list-heading" className="card-title">
            Your alarms
          </h2>
          <button
            type="button"
            className="button"
            onClick={() => openCreate(true)}
            data-testid="folder-create-open-button"
          >
            New group
          </button>
        </div>

        {loading ? (
          <ul className="skeleton-list" data-testid="folder-list-skeleton">
            {[0, 1, 2].map((row) => (
              <li key={row} className="skeleton-row" />
            ))}
          </ul>
        ) : (
          <div className="board">
            {alarms.length > 0 ? (
              <p className="field-hint board-hint">
                Drag an alarm onto a group to move it there, or use its menu.
              </p>
            ) : null}

            {/* Shown whenever there is an alarm to drag out of a group. */}
            {alarms.length > 0 ? (
              <section
                className="board-section"
                aria-labelledby="loose-alarms-heading"
                data-testid="loose-alarm-list-container"
                {...dropZone(null)}
              >
                <div className="board-section-header">
                  <h3 id="loose-alarms-heading" className="board-section-title">
                    Not in a group
                  </h3>
                  <span className="folder-counts">
                    {looseAlarms.length} alarm{looseAlarms.length === 1 ? '' : 's'}
                  </span>
                </div>
                {looseAlarms.length > 0 ? (
                  tiles(looseAlarms, LOOSE_TILE_IDS, 'loose-alarm-list')
                ) : (
                  <p className="empty-state board-empty">
                    None. Drag an alarm here to take it out of its group.
                  </p>
                )}
              </section>
            ) : null}

            {groups.length > 0 ? (
              <ul className="board-groups" data-testid="folder-list">
                {groups.map((folder) => {
                  const own = inSection(folder.id);
                  const folded = foldedGroups.has(folder.id);
                  return (
                    // Each group a tile of its own, which folds to its header.
                    <li
                      key={folder.id}
                      className="board-section"
                      data-folder-id={folder.id}
                      data-folded={folded || undefined}
                      {...dropZone(folder.id)}
                    >
                      {/*
                        The header is the group's row: the framework finds a
                        group by this row's text, which is why the tiles sit
                        beside it rather than inside it.
                      */}
                      <div
                        className="folder-row board-section-header"
                        data-testid="folder-row"
                        data-folder-id={folder.id}
                      >
                        <div className="board-group-name">
                          <Link
                            className="folder-link"
                            to={`/folders/${folder.id}`}
                            data-testid="folder-link"
                          >
                            {folder.name}
                          </Link>
                          <span className="folder-counts" data-testid="folder-counts">
                            {folder.alarmCount} alarm{folder.alarmCount === 1 ? '' : 's'},{' '}
                            {folder.enabledCount} enabled
                          </span>
                        </div>
                        <RowMenu
                          label={`Actions for ${folder.name}`}
                          testId="folder-actions-button"
                          items={[
                            {
                              label: 'Rename',
                              onSelect: () => openRename(folder),
                              testId: 'folder-rename-button',
                            },
                            {
                              label: 'Delete',
                              danger: true,
                              onSelect: () => setPendingDelete(folder),
                              testId: 'folder-delete-button',
                            },
                          ]}
                        />
                        {/* Down folds the group to this row, as Up next folds; up opens it. */}
                        <button
                          type="button"
                          className="group-fold"
                          aria-label={`Alarms in ${folder.name}`}
                          aria-expanded={!folded}
                          onClick={() => setGroupFolded(userId, folder.id, !folded)}
                          data-testid="folder-fold-button"
                        >
                          <ChevronDownIcon size={20} />
                        </button>
                      </div>
                      {folded ? null : own.length > 0 ? (
                        tiles(own, GROUPED_TILE_IDS)
                      ) : (
                        <p className="empty-state board-empty">
                          No alarms yet. Drag one here.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="empty-state" data-testid="folder-list-empty">
                No groups yet. Alarms work without one — make a group when you have
                enough to sort.
              </p>
            )}
          </div>
        )}
      </section>

      <NameDialog
        open={renaming !== undefined}
        onOpenChange={(open) => {
          if (!open) setRenaming(undefined);
        }}
        title="Rename group"
        label="Group name"
        value={renamed}
        onValueChange={setRenamed}
        onSubmit={() => {
          if (renaming) renameFolder.mutate({ id: renaming.id, name: renamed });
        }}
        submitLabel="Save name"
        busy={renameFolder.isPending}
        error={renameNameError}
        focusOnClose={() => renaming && groupMenuButton(renaming.id)}
        testId="folder-rename-dialog"
      />

      <NameDialog
        open={creating}
        onOpenChange={openCreate}
        title="New group"
        description="A group is a set of alarms you start together — a workout, a wind-down, a work block."
        label="Group name"
        value={name}
        onValueChange={setName}
        onSubmit={() => createFolder.mutate(name)}
        submitLabel="Create group"
        busy={createFolder.isPending}
        error={nameError}
        testId="folder-create-dialog"
      />

      <ConfirmDialog
        open={pendingDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(undefined);
        }}
        title="Delete group"
        description={
          pendingDelete
            ? `Deleting "${pendingDelete.name}" also deletes its ${pendingDelete.alarmCount} alarm${
                pendingDelete.alarmCount === 1 ? '' : 's'
              }. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete group"
        busy={deleteFolder.isPending}
        onConfirm={() => {
          if (pendingDelete) deleteFolder.mutate(pendingDelete);
        }}
        // Backing out goes back to the group's ⋯ button. A deleted group takes
        // it along, so the next group's has it, or the one before's.
        focusOnClose={(deleted) => {
          if (!pendingDelete) return undefined;
          if (!deleted) return groupMenuButton(pendingDelete.id);
          const nearest = nextOrPrevious(groups, pendingDelete.id);
          return nearest ? groupMenuButton(nearest.id) : newGroupButton();
        }}
        testId="folder-delete-dialog"
      />

      <ConfirmDialog
        open={pendingAlarmDelete !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingAlarmDelete(undefined);
        }}
        title="Delete alarm"
        description={
          pendingAlarmDelete ? `Deleting "${pendingAlarmDelete.name}" cannot be undone.` : ''
        }
        confirmLabel="Delete alarm"
        busy={deleteAlarm.isPending}
        onConfirm={() => {
          if (pendingAlarmDelete) deleteAlarm.mutate(pendingAlarmDelete);
        }}
        // Likewise for a tile, within its section: the last to go leaves the
        // focus with its group, or for an alarm in no group, with New group.
        focusOnClose={(deleted) => {
          const alarm = pendingAlarmDelete;
          if (!alarm) return undefined;
          if (!deleted) return tileMenuButton(alarm.id);
          const nearest = nextOrPrevious(inSection(alarm.folderId), alarm.id);
          if (nearest) return tileMenuButton(nearest.id);
          return alarm.folderId ? groupMenuButton(alarm.folderId) : newGroupButton();
        }}
        testId="alarm-tile-delete-dialog"
      />
    </main>
  );
}
