import type { DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { describeRule, describeWindow, type Alarm } from '../api/types';
import { ringsInDay } from '../lib/dayRings';
import { clock } from '../lib/when';
import { PlayIcon, StopIcon } from './icons';
import { RingMarks } from './RingMarks';
import { RowMenu, type RowMenuItem } from './RowMenu';

/** What a dragged tile carries, so a drop can tell an alarm from anything else. */
export const ALARM_DRAG_TYPE = 'application/x-nudgely-alarm';

/** Time and recurrence in one line, for a tile that has no room for a table. */
export function scheduleLine(alarm: Alarm): string {
  return `${clock(alarm.timeOfDay)} · ${describeRule(alarm.rule)}`;
}

/**
 * The test ids a tile answers to. An alarm in no group keeps the ids its row
 * had before tiles, so the framework's dashboard page finds it as it did.
 */
export interface TileTestIds {
  tile: string;
  link: string;
  schedule: string;
}

export const LOOSE_TILE_IDS: TileTestIds = {
  tile: 'loose-alarm-row',
  link: 'loose-alarm-link',
  schedule: 'loose-alarm-schedule',
};

export const GROUPED_TILE_IDS: TileTestIds = {
  tile: 'group-alarm-tile',
  link: 'group-alarm-link',
  schedule: 'group-alarm-schedule',
};

interface AlarmTileProps {
  alarm: Alarm;
  ids: TileTestIds;
  /** This tile is the one being dragged. */
  dragging: boolean;
  /** A move of this alarm is on its way to the server. */
  moving: boolean;
  menuItems: RowMenuItem[];
  onDragStart: (alarm: Alarm) => void;
  onDragEnd: () => void;
  /** It has a ring still to come from a press of play, so play is a stop. */
  playing: boolean;
  /** A play or a stop of this alarm is on its way to the server. */
  starting: boolean;
  onPlay: (alarm: Alarm) => void;
  onStop: (alarm: Alarm) => void;
}

/**
 * One alarm on the dashboard: dragged onto another group to move it, clicked
 * to open it, and played from its button, which plays it now as if now were
 * its start time. A mark for each ring in its day draws its pattern.
 *
 * The name is a link stretched over the whole tile, so a click anywhere opens
 * the alarm. It is not draggable itself, which hands the drag to the tile:
 * a link left draggable would drag its address instead. Dragging needs a
 * mouse, so the menu offers the same moves for a keyboard or a phone.
 */
export function AlarmTile({
  alarm,
  ids,
  dragging,
  moving,
  menuItems,
  onDragStart,
  onDragEnd,
  playing,
  starting,
  onPlay,
  onStop,
}: AlarmTileProps) {
  const repeatWindow = describeWindow(alarm);

  function startDrag(event: DragEvent<HTMLLIElement>) {
    event.dataTransfer.setData(ALARM_DRAG_TYPE, alarm.id);
    event.dataTransfer.setData('text/plain', alarm.name);
    event.dataTransfer.effectAllowed = 'move';
    onDragStart(alarm);
  }

  const classes = ['alarm-tile'];
  if (!alarm.enabled) classes.push('alarm-tile-off');
  if (dragging) classes.push('alarm-tile-dragging');
  if (moving) classes.push('alarm-tile-moving');

  return (
    <li
      className={classes.join(' ')}
      draggable
      onDragStart={startDrag}
      onDragEnd={onDragEnd}
      aria-busy={moving || undefined}
      data-testid={ids.tile}
      data-alarm-id={alarm.id}
    >
      <Link
        className="alarm-tile-link"
        to={`/alarms/${alarm.id}/edit`}
        draggable={false}
        data-testid={ids.link}
      >
        {alarm.name}
      </Link>
      <span className="alarm-tile-schedule" data-testid={ids.schedule}>
        {scheduleLine(alarm)}
        {alarm.enabled ? '' : ' · disabled'}
        {alarm.selfDestruct ? ' · self-destructs' : ''}
      </span>
      <RingMarks count={ringsInDay(alarm)} testId="alarm-tile-rings" />
      {repeatWindow ? <span className="alarm-tile-detail">{repeatWindow}</span> : null}
      <span className="alarm-tile-menu">
        <RowMenu
          label={`Actions for ${alarm.name}`}
          testId="alarm-tile-actions-button"
          items={menuItems}
        />
      </span>
      <span className="alarm-tile-play">
        <button
          type="button"
          className="alarm-tile-play-button"
          aria-label={`${playing ? 'Stop' : 'Play'} ${alarm.name}`}
          // Not disabled while it goes: a disabled button loses the focus.
          aria-disabled={starting || undefined}
          data-playing={playing || undefined}
          onClick={() => {
            if (starting) return;
            if (playing) onStop(alarm);
            else onPlay(alarm);
          }}
          data-testid={playing ? 'alarm-tile-stop-button' : 'alarm-tile-play-button'}
        >
          {playing ? <StopIcon size={14} /> : <PlayIcon size={14} />}
        </button>
      </span>
    </li>
  );
}
