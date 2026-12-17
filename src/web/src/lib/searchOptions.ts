import type { Alarm, Folder, Sequence } from '../api/types';
import type { Pick } from './recent';

/** One row of the search's results, and what choosing it does. */
export type SearchOption =
  | { kind: 'sequence'; key: string; sequence: Sequence }
  /** Its details when they are loaded; a recent pick may have only its name. */
  | { kind: 'alarm'; key: string; id: string; name: string; alarm?: Alarm }
  | { kind: 'group'; key: string; folder: Folder }
  | { kind: 'make'; key: string; name: string };

export interface SearchSection {
  key: 'recent' | 'sequences' | 'alarms' | 'groups' | 'make';
  label: string;
  options: SearchOption[];
}

/** No more than this many of a kind, so Make is never far below. */
export const SECTION_LIMIT = 5;

/** The server's search accepts no more than this (`q` on `/alarms`). */
export const SEARCH_MAX_LENGTH = 100;

/** An alarm's name is no longer than this, so Make keeps no more of the words. */
export const NAME_MAX_LENGTH = 80;

const fold = (text: string) => text.trim().toLocaleLowerCase();

/** Names containing the text, those starting with it first, then by name. */
function ranked<T>(items: readonly T[], name: (item: T) => string, text: string): T[] {
  const needle = fold(text);
  return items
    .filter((item) => fold(name(item)).includes(needle))
    .map((item) => ({ item, starts: fold(name(item)).startsWith(needle) ? 0 : 1 }))
    .sort((a, b) => a.starts - b.starts || name(a.item).localeCompare(name(b.item)))
    .map(({ item }) => item)
    .slice(0, SECTION_LIMIT);
}

/**
 * What the search offers for some text: sequences to start, alarms and
 * groups to open, and always a new alarm by that name last.
 *
 * The alarms are the server's answer to a search, which may be for slightly
 * older text while the box waits out its debounce (A-06), so they are
 * narrowed to the text again here: an alarm whose name contains "tea"
 * contains "te" too, so the older answer already holds it.
 */
export function searchSections(input: {
  text: string;
  sequences: readonly Sequence[];
  alarms: readonly Alarm[];
  folders: readonly Folder[];
}): SearchSection[] {
  const text = input.text.trim();
  if (!text) return [];

  const sections: SearchSection[] = [];
  const sequences = ranked(input.sequences, (item) => item.name, text);
  if (sequences.length > 0) {
    sections.push({
      key: 'sequences',
      label: 'Sequences',
      options: sequences.map((sequence) => ({
        kind: 'sequence',
        key: `sequence:${sequence.id}`,
        sequence,
      })),
    });
  }

  const alarms = ranked(input.alarms, (item) => item.name, text);
  if (alarms.length > 0) {
    sections.push({
      key: 'alarms',
      label: 'Alarms',
      options: alarms.map((alarm) => ({
        kind: 'alarm',
        key: `alarm:${alarm.id}`,
        id: alarm.id,
        name: alarm.name,
        alarm,
      })),
    });
  }

  const folders = ranked(input.folders, (item) => item.name, text);
  if (folders.length > 0) {
    sections.push({
      key: 'groups',
      label: 'Groups',
      options: folders.map((folder) => ({ kind: 'group', key: `group:${folder.id}`, folder })),
    });
  }

  sections.push({
    key: 'make',
    label: 'Make',
    options: [{ kind: 'make', key: 'make', name: text.slice(0, NAME_MAX_LENGTH).trim() }],
  });
  return sections;
}

/**
 * Recent picks as options, for the search before anything is typed, with
 * their names as they are now. A pick whose sequence or group has gone is
 * dropped; an alarm is kept unless `alarms` is given and lacks it, because
 * only the dashboard holds every alarm.
 */
export function recentSection(
  picks: readonly Pick[],
  known: {
    sequences: readonly Sequence[] | undefined;
    folders: readonly Folder[] | undefined;
    alarms?: readonly Alarm[] | undefined;
  },
): { options: SearchOption[]; gone: Pick[] } {
  const options: SearchOption[] = [];
  const gone: Pick[] = [];

  for (const pick of picks) {
    if (pick.kind === 'sequence') {
      if (!known.sequences) continue;
      const sequence = known.sequences.find((item) => item.id === pick.id);
      if (sequence) options.push({ kind: 'sequence', key: `sequence:${pick.id}`, sequence });
      else gone.push(pick);
    } else if (pick.kind === 'group') {
      if (!known.folders) continue;
      const folder = known.folders.find((item) => item.id === pick.id);
      if (folder) options.push({ kind: 'group', key: `group:${pick.id}`, folder });
      else gone.push(pick);
    } else {
      const alarm = known.alarms?.find((item) => item.id === pick.id);
      if (known.alarms && !alarm) gone.push(pick);
      else {
        options.push({
          kind: 'alarm',
          key: `alarm:${pick.id}`,
          id: pick.id,
          name: alarm?.name ?? pick.name,
          alarm,
        });
      }
    }
  }

  return { options, gone };
}

/** What a pick of an option is remembered as; a new alarm is not remembered. */
export function pickFor(option: SearchOption): Pick | undefined {
  switch (option.kind) {
    case 'sequence':
      return { kind: 'sequence', id: option.sequence.id, name: option.sequence.name };
    case 'alarm':
      return { kind: 'alarm', id: option.id, name: option.name };
    case 'group':
      return { kind: 'group', id: option.folder.id, name: option.folder.name };
    case 'make':
      return undefined;
  }
}
