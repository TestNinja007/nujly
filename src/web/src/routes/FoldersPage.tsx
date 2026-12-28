import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { folderList, upNextList } from '../api/queries';
import type { Alarm, AlarmList, Folder } from '../api/types';
import { AlarmTile, LOOSE_TILE_IDS } from '../components/AlarmTile';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DashboardStart } from '../components/DashboardStart';
import { GroupColorDialog } from '../components/GroupColorDialog';
import { GroupCover } from '../components/GroupCover';
import { MoveDialog } from '../components/MoveDialog';
import { NameDialog } from '../components/NameDialog';
import { NowAndNext } from '../components/NowAndNext';
import type { RowMenuItem } from '../components/RowMenu';
import { useToast } from '../components/Toaster';
import { useAlarmRuns } from '../hooks/useAlarmRuns';
import { BOARD_KEY, useMoveAlarm } from '../hooks/useMoveAlarm';
import { useNow } from '../hooks/useNow';
import { isPlaying } from '../lib/alarmRun';
import { coverTop, soonestRing } from '../lib/covers';
import { nextOrPrevious } from '../lib/nextOrPrevious';

/**
 * Every alarm, a page at a time. The list endpoint stops at 100 a page, and
 * the covers show which of a group's alarms is playing or rings next, so the
 * dashboard needs all of them, not the first page.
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
  const [colouring, setColouring] = useState<Folder | undefined>();
  const [pendingDelete, setPendingDelete] = useState<Folder | undefined>();
  const [pendingAlarmDelete, setPendingAlarmDelete] = useState<Alarm | undefined>();
  /** The alarm whose list of places to move to is open. */
  const [moveFor, setMoveFor] = useState<Alarm | undefined>();
  /** The alarms and groups deleted from here. Their lists hold each until read again. */
  const deletedIds = useRef(new Set<string>());

  const folders = useQuery(folderList);

  /*
   * Every alarm, grouped or not. The ones in no group head the dashboard as
   * tiles rather than hiding in a box called Unfiled (R-20): an alarm made in
   * the moment belongs at the top level until its owner decides otherwise.
   * The rest show on their group's cover.
   */
  const board = useQuery({ queryKey: BOARD_KEY, queryFn: fetchEveryAlarm });
  // What is playing and what rings next, from the poll the Running card and
  // Up next read, so a tile's play turns to stop with the card, and a cover
  // shows the same ring Up next does.
  const upcoming = useQuery({ ...upNextList, refetchInterval: 60_000 });
  const runs = useAlarmRuns();
  const alarmRuns = upcoming.data?.alarmRuns ?? [];
  const runOf = new Map(alarmRuns.map((run) => [run.alarmId, run]));
  // Read often while something plays, so play comes back once its last ring has rung.
  const now = useNow(runOf.size > 0 ? 5_000 : 60_000);

  const groups = folders.data?.items ?? [];
  const alarms = board.data ?? [];
  const looseAlarms = alarms.filter((alarm) => alarm.folderId === null);
  const rings = upcoming.data?.items ?? [];
  const soonest = soonestRing(rings, now);

  /** After any change to an alarm: the dashboard, the counts, and what fires next. */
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

  const recolourFolder = useMutation({
    mutationFn: (next: { id: string; color: string }) =>
      api.patch<Folder>(`/folders/${next.id}`, { color: next.color }),
    onSuccess: async (folder) => {
      setColouring(undefined);
      await queryClient.invalidateQueries({ queryKey: ['folders'] });
      void queryClient.invalidateQueries({ queryKey: ['folder', folder.id] });
      toast.push('success', `"${folder.name}" has its new colour.`);
    },
  });

  const deleteFolder = useMutation({
    // R-10: the confirmation flag is part of the request, not a UI-only concept.
    mutationFn: (folder: Folder) => api.delete<void>(`/folders/${folder.id}?confirm=true`),
    onSuccess: async (_result, folder) => {
      deletedIds.current.add(folder.id);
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

  const move = useMoveAlarm(groups);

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

  /**
   * Turn all on or off, from a group's menu, as the front page promises
   * (decided 25 December 2026). Only the alarms that change are sent, a
   * hundred at a time, the most bulk-enable takes. Turning on skips the
   * overlap check, as turning one alarm on does (docs/decisions/0004).
   */
  const switchGroup = useMutation({
    mutationFn: async ({ enabled, ids }: { folder: Folder; enabled: boolean; ids: string[] }) => {
      for (let start = 0; start < ids.length; start += 100) {
        await api.post<AlarmList>('/alarms/bulk-enable', {
          ids: ids.slice(start, start + 100),
          enabled,
        });
      }
    },
    onSuccess: (_result, { folder, enabled }) => {
      toast.push('success', `Every alarm in "${folder.name}" is ${enabled ? 'on' : 'off'}.`);
    },
    onError: (error) => {
      toast.push('error', error instanceof ApiError ? error.message : 'Could not change the alarms.');
    },
    onSettled: async () => {
      await refreshAfterAlarmChange();
      void queryClient.invalidateQueries({ queryKey: ['folder'] });
      void queryClient.invalidateQueries({ queryKey: ['folder-summary'] });
    },
  });

  const deleteAlarm = useMutation({
    mutationFn: (alarm: Alarm) => api.delete<void>(`/alarms/${alarm.id}`),
    onSuccess: (_result, alarm) => {
      deletedIds.current.add(alarm.id);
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

  const colourError =
    recolourFolder.error instanceof ApiError
      ? recolourFolder.error.message
      : recolourFolder.error
        ? 'Could not save the colour.'
        : undefined;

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

  function openColour(folder: Folder) {
    setColouring(folder);
    recolourFolder.reset();
  }

  function tileMenu(alarm: Alarm): RowMenuItem[] {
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
      {
        label: 'Move…',
        onSelect: () => setMoveFor(alarm),
        testId: 'alarm-tile-move-button',
      },
      {
        label: 'Delete',
        danger: true,
        onSelect: () => setPendingAlarmDelete(alarm),
        testId: 'alarm-tile-delete-button',
      },
    ];
  }

  function groupMenu(folder: Folder): RowMenuItem[] {
    // Each is offered only when it would change something, and neither for
    // an empty group, or before every alarm has loaded.
    const own = alarms.filter((alarm) => alarm.folderId === folder.id);
    const off = own.filter((alarm) => !alarm.enabled).map((alarm) => alarm.id);
    const on = own.filter((alarm) => alarm.enabled).map((alarm) => alarm.id);
    const switches: RowMenuItem[] = [];
    if (off.length > 0) {
      switches.push({
        label: 'Turn all on',
        onSelect: () => switchGroup.mutate({ folder, enabled: true, ids: off }),
        testId: 'folder-enable-all-button',
      });
    }
    if (on.length > 0) {
      switches.push({
        label: 'Turn all off',
        onSelect: () => switchGroup.mutate({ folder, enabled: false, ids: on }),
        testId: 'folder-disable-all-button',
      });
    }
    return [
      ...switches,
      { label: 'Rename', onSelect: () => openRename(folder), testId: 'folder-rename-button' },
      { label: 'Colour', onSelect: () => openColour(folder), testId: 'folder-color-button' },
      {
        label: 'Delete',
        danger: true,
        onSelect: () => setPendingDelete(folder),
        testId: 'folder-delete-button',
      },
    ];
  }

  const loading = folders.isLoading || board.isLoading;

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
            {looseAlarms.length > 0 ? (
              <section
                className="board-section"
                aria-labelledby="loose-alarms-heading"
                data-testid="loose-alarm-list-container"
              >
                <div className="board-section-header">
                  <h3 id="loose-alarms-heading" className="board-section-title">
                    Not in a group
                  </h3>
                  <span className="folder-counts">
                    {looseAlarms.length} alarm{looseAlarms.length === 1 ? '' : 's'}
                  </span>
                </div>
                <ul className="tile-grid" data-testid="loose-alarm-list">
                  {looseAlarms.map((alarm) => (
                    <AlarmTile
                      key={alarm.id}
                      alarm={alarm}
                      ids={LOOSE_TILE_IDS}
                      moving={move.isPending && move.variables?.alarm.id === alarm.id}
                      menuItems={tileMenu(alarm)}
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
              </section>
            ) : null}

            {groups.length > 0 ? (
              <section className="board-section" aria-labelledby="groups-heading">
                <div className="board-section-header">
                  <h3 id="groups-heading" className="board-section-title">
                    Groups
                  </h3>
                  <span className="folder-counts">
                    {groups.length} group{groups.length === 1 ? '' : 's'}
                  </span>
                </div>
                <ul className="cover-grid" data-testid="folder-list">
                  {groups.map((folder) => {
                    // Until the rings have come, the cover shows no alarm rather
                    // than one that is about to change.
                    const top = upcoming.isPending
                      ? undefined
                      : coverTop(folder.id, alarms, rings, alarmRuns, now);
                    return (
                      <GroupCover
                        key={folder.id}
                        folder={folder}
                        top={top}
                        soonest={
                          top?.kind === 'next' &&
                          top.ring.alarmId === soonest?.alarmId &&
                          top.ring.utc === soonest.utc
                        }
                        menuItems={groupMenu(folder)}
                        now={now}
                      />
                    );
                  })}
                </ul>
              </section>
            ) : (
              <p className="empty-state" data-testid="folder-list-empty">
                No groups yet. Alarms work without one — make a group when you have
                enough to sort.
              </p>
            )}
          </div>
        )}
      </section>

      <MoveDialog
        alarm={moveFor}
        groups={groups}
        onOpenChange={(open) => {
          if (!open) setMoveFor(undefined);
        }}
        onMove={(folderId) => {
          if (moveFor) move.mutate({ alarm: moveFor, folderId });
          setMoveFor(undefined);
        }}
        // Back to the tile's menu, or, as the tile leaves with a moved alarm,
        // to the cover of the group it went to.
        focusOnClose={(alarm, movedTo) =>
          movedTo === undefined
            ? document.querySelector<HTMLElement>(
                `[data-alarm-id="${alarm.id}"] [data-testid="alarm-tile-actions-button"]`,
              )
            : document.querySelector<HTMLElement>(
                `[data-testid="group-cover"][data-folder-id="${movedTo ?? ''}"] .group-cover-link`,
              )
        }
      />

      <GroupColorDialog
        folder={colouring}
        onOpenChange={(open) => {
          if (!open) setColouring(undefined);
        }}
        onSave={(color) => {
          if (colouring) recolourFolder.mutate({ id: colouring.id, color });
        }}
        focusOnClose={(folder) =>
          document.querySelector<HTMLElement>(
            `[data-testid="group-cover"][data-folder-id="${folder.id}"] [data-testid="folder-actions-button"]`,
          )
        }
        busy={recolourFolder.isPending}
        error={colourError}
      />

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
          return (
            nextOrPrevious(groups, pendingDelete.id, deletedIds.current, groupMenuButton) ??
            newGroupButton()
          );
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
        // Likewise for a tile. Only the alarms in no group have tiles here, so
        // the last of them to go leaves the focus with New group.
        focusOnClose={(deleted) => {
          const alarm = pendingAlarmDelete;
          if (!alarm) return undefined;
          if (!deleted) return tileMenuButton(alarm.id);
          return (
            nextOrPrevious(looseAlarms, alarm.id, deletedIds.current, tileMenuButton) ??
            newGroupButton()
          );
        }}
        testId="alarm-tile-delete-dialog"
      />
    </main>
  );
}
