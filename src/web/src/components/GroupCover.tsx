import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { describeRule, describeWindow, type Alarm, type Folder } from '../api/types';
import type { CoverTop } from '../lib/covers';
import { coverShades } from '../lib/groupColors';
import { clock, instantParts, ringParts } from '../lib/when';
import { RowMenu, type RowMenuItem } from './RowMenu';

interface GroupCoverProps {
  folder: Folder;
  /** Undefined until the rings have come: the card keeps its place, empty. */
  top: CoverTop | undefined;
  /** The top ring is the first still to come of all the person's alarms. */
  soonest: boolean;
  menuItems: RowMenuItem[];
  now: Date;
}

/** What an alarm does, in a line: its repeat window, or else its days. */
function whatItDoes(alarm: Alarm): string {
  return describeWindow(alarm) ?? describeRule(alarm.rule);
}

/** The alarm on top of the stack, laid out as sample E's: name and time, then what it does and when. */
function TopAlarm({ top, soonest, now }: { top: CoverTop; soonest: boolean; now: Date }) {
  if (top.kind === 'empty') {
    return <span className="group-cover-alarm group-cover-alarm-empty">No alarms yet</span>;
  }

  const { alarm } = top;
  let corner;
  let when = '';
  if (top.kind === 'playing') {
    corner = <span className="group-cover-chip">Running</span>;
    const at = instantParts(top.progress.nextAt.toISOString(), now)?.time ?? '';
    when = `${top.progress.nextIndex} of ${top.progress.ringCount} at ${at}`;
  } else if (top.kind === 'next') {
    const parts = ringParts(top.ring.local, { timeZone: top.ring.timezone, relative: true, now });
    corner = <span className="group-cover-time">{parts?.time ?? clock(alarm.timeOfDay)}</span>;
    when = soonest ? 'next' : (parts?.day ?? '');
  } else {
    corner = <span className="group-cover-time">{clock(alarm.timeOfDay)}</span>;
    when = alarm.enabled ? '' : 'off';
  }

  return (
    <span className="group-cover-alarm" data-testid="group-cover-alarm" data-kind={top.kind}>
      <span className="group-cover-alarm-name">{alarm.name}</span>
      {corner}
      <span className="group-cover-alarm-detail">{whatItDoes(alarm)}</span>
      <span className="group-cover-alarm-when">{when}</span>
    </span>
  );
}

/**
 * A group on the dashboard, as sample E draws it: a cover tinted in its
 * colour, its name and counts, and on top of a little stack the alarm that
 * is playing in it or rings next. The whole cover opens the group's page.
 *
 * The header carries the ids the group's row always had (`folder-row`,
 * `folder-link`, `folder-actions-button`), and only the header, so the test
 * framework still finds a group by its row's text and an alarm's name on
 * the cover can never make two groups match.
 */
export function GroupCover({ folder, top, soonest, menuItems, now }: GroupCoverProps) {
  const shades = coverShades(folder.color);
  const style = { '--cover-tint': shades.tint, '--cover-ink': shades.ink } as CSSProperties;

  return (
    <li className="group-cover" style={style} data-folder-id={folder.id} data-testid="group-cover">
      <div className="folder-row group-cover-header" data-testid="folder-row" data-folder-id={folder.id}>
        <Link className="folder-link group-cover-link" to={`/folders/${folder.id}`} data-testid="folder-link">
          {folder.name}
        </Link>
        <span className="folder-counts" data-testid="folder-counts">
          {folder.alarmCount} alarm{folder.alarmCount === 1 ? '' : 's'}, {folder.enabledCount} enabled
        </span>
        <RowMenu label={`Actions for ${folder.name}`} testId="folder-actions-button" items={menuItems} />
      </div>
      <span className="group-cover-stack" data-stacked={folder.alarmCount > 1 || undefined}>
        {top ? (
          <TopAlarm top={top} soonest={soonest} now={now} />
        ) : (
          <span className="group-cover-alarm group-cover-alarm-waiting" aria-hidden="true" />
        )}
      </span>
    </li>
  );
}
