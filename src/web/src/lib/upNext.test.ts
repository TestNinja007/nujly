import { describe, expect, it } from 'vitest';
import type { RecentRing, UpcomingOccurrence } from '../api/types';
import { upNextRows } from './upNext';

const NOW = new Date('2026-12-17T19:50:00.000Z');
const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000).toISOString();

function due(alarmId: string, inMinutes: number): UpcomingOccurrence {
  return {
    alarmId,
    alarmName: alarmId,
    folderId: null,
    folderName: null,
    timezone: 'America/Toronto',
    note: null,
    speechText: null,
    speechFinalText: null,
    speechVoice: null,
    indexInDay: 1,
    countInDay: 1,
    utc: minutes(inMinutes),
    local: minutes(inMinutes),
  };
}

function rang(alarmId: string, minutesAgo: number, played = false): RecentRing {
  return {
    alarmId,
    alarmName: alarmId,
    folderId: null,
    folderName: null,
    timezone: 'America/Toronto',
    utc: minutes(-minutesAgo),
    local: minutes(-minutesAgo),
    played,
  };
}

const ids = (rows: { alarmId: string }[]) => rows.map((row) => row.alarmId);

describe('Up next', () => {
  it('lists what is to come, each alarm once, at its next ring', () => {
    const rows = upNextRows([due('a', 5), due('a', 50), due('b', 20)], [], NOW);
    expect(ids(rows.next)).toEqual(['a', 'b']);
    expect(rows.earlier).toEqual([]);
  });

  it('fills the rows left with what rang most recently', () => {
    const rows = upNextRows(
      [due('a', 5), due('b', 20)],
      [rang('c', 10, true), rang('d', 30), rang('e', 60), rang('f', 90)],
      NOW,
    );
    expect(ids(rows.next)).toEqual(['a', 'b']);
    expect(ids(rows.earlier)).toEqual(['c', 'd', 'e']);
  });

  it('shows only what rang, when nothing is to come', () => {
    const rows = upNextRows([], [rang('c', 10), rang('d', 30)], NOW);
    expect(rows.next).toEqual([]);
    expect(ids(rows.earlier)).toEqual(['c', 'd']);
  });

  it('gives a row back to a ring to come, and lists no alarm twice', () => {
    const recent = [rang('a', 10), rang('b', 20), rang('c', 30), rang('d', 40), rang('e', 50)];
    expect(ids(upNextRows([], recent, NOW).earlier)).toEqual(['a', 'b', 'c', 'd', 'e']);
    const rows = upNextRows([due('f', 5), due('a', 40)], recent, NOW);
    expect(ids(rows.next)).toEqual(['f', 'a']);
    expect(ids(rows.earlier)).toEqual(['b', 'c', 'd']);
  });

  it('counts a ring to come that has since come due as rung', () => {
    const rows = upNextRows([due('a', -2), due('b', 20)], [rang('c', 10)], NOW);
    expect(ids(rows.next)).toEqual(['b']);
    expect(ids(rows.earlier)).toEqual(['a', 'c']);
    expect(rows.earlier[0]?.played).toBe(false);
  });

  it('lists five at most', () => {
    const upcoming = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => due(id, index + 1));
    const rows = upNextRows(upcoming, [rang('g', 1)], NOW);
    expect(ids(rows.next)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(rows.earlier).toEqual([]);
  });
});
