import { describe, expect, it } from 'vitest';
import type { Alarm, Folder, Sequence } from '../api/types';
import {
  NAME_MAX_LENGTH,
  SECTION_LIMIT,
  pickFor,
  recentSection,
  searchSections,
} from './searchOptions';

const sequence = (id: string, name: string) => ({ id, name }) as Sequence;
const alarm = (id: string, name: string) => ({ id, name }) as Alarm;
const folder = (id: string, name: string) => ({ id, name }) as Folder;

const names = (text: string, input: Parameters<typeof searchSections>[0]) =>
  searchSections({ ...input, text }).map((section) => [
    section.key,
    section.options.map((option) =>
      option.kind === 'sequence'
        ? option.sequence.name
        : option.kind === 'group'
          ? option.folder.name
          : option.name,
    ),
  ]);

describe('the search', () => {
  const sequences = [sequence('s1', 'Morning stretch'), sequence('s2', 'Stand up')];
  const alarms = [alarm('a1', 'Tea'), alarm('a2', 'Green tea'), alarm('a3', 'Stretch your legs')];
  const folders = [folder('f1', 'Work day'), folder('f2', 'Stretches')];

  it('offers nothing for nothing', () => {
    expect(searchSections({ text: '  ', sequences, alarms, folders })).toEqual([]);
  });

  it('offers sequences, then alarms, then groups, then a new alarm', () => {
    expect(names('stretch', { text: '', sequences, alarms, folders })).toEqual([
      ['sequences', ['Morning stretch']],
      ['alarms', ['Stretch your legs']],
      ['groups', ['Stretches']],
      ['make', ['stretch']],
    ]);
  });

  it('puts names that start with the text first, ignoring case', () => {
    expect(names('TEA', { text: '', sequences, alarms, folders })).toEqual([
      ['alarms', ['Tea', 'Green tea']],
      ['make', ['TEA']],
    ]);
  });

  it('narrows an older answer from the server to the text', () => {
    // The server answered for "te"; the box now says "tea".
    expect(names('tea', { text: '', sequences: [], alarms, folders: [] })).toEqual([
      ['alarms', ['Tea', 'Green tea']],
      ['make', ['tea']],
    ]);
  });

  it(`shows no more than ${SECTION_LIMIT} of a kind`, () => {
    const many = Array.from({ length: 9 }, (_, index) => alarm(`a${index}`, `Walk ${index}`));
    const [section] = searchSections({ text: 'walk', sequences: [], alarms: many, folders: [] });
    expect(section?.options).toHaveLength(SECTION_LIMIT);
  });

  it('makes a name no longer than an alarm name may be', () => {
    const long = `${'a'.repeat(NAME_MAX_LENGTH - 1)} and more`;
    const [make] = searchSections({ text: long, sequences: [], alarms: [], folders: [] });
    expect(make?.options[0]).toMatchObject({ name: 'a'.repeat(NAME_MAX_LENGTH - 1) });
  });

  it('makes a new alarm by the words as typed, trimmed', () => {
    const sections = searchSections({ text: '  tea at 4 ', sequences: [], alarms: [], folders: [] });
    expect(sections).toEqual([
      { key: 'make', label: 'Make', options: [{ kind: 'make', key: 'make', name: 'tea at 4' }] },
    ]);
  });
});

describe('recent picks in the search', () => {
  const picks = [
    { kind: 'sequence', id: 's1', name: 'Morning stretch' },
    { kind: 'group', id: 'gone', name: 'Old group' },
    { kind: 'alarm', id: 'a1', name: 'Tea (old name)' },
  ] as const;

  it('drops what has gone and keeps names as they are now', () => {
    const { options, gone } = recentSection(picks, {
      sequences: [sequence('s1', 'Morning stretch')],
      folders: [folder('f1', 'Work day')],
      alarms: [alarm('a1', 'Tea')],
    });
    expect(options.map((option) => option.key)).toEqual(['sequence:s1', 'alarm:a1']);
    expect(options[1]).toMatchObject({ kind: 'alarm', name: 'Tea' });
    expect(gone).toEqual([picks[1]]);
  });

  it('keeps an alarm it cannot check, by its remembered name', () => {
    const { options, gone } = recentSection(picks, { sequences: undefined, folders: undefined });
    expect(options).toEqual([
      { kind: 'alarm', key: 'alarm:a1', id: 'a1', name: 'Tea (old name)', alarm: undefined },
    ]);
    expect(gone).toEqual([]);
  });

  it('remembers every pick but a new alarm', () => {
    expect(pickFor({ kind: 'make', key: 'make', name: 'tea' })).toBeUndefined();
    expect(pickFor({ kind: 'alarm', key: 'alarm:a1', id: 'a1', name: 'Tea' })).toEqual({
      kind: 'alarm',
      id: 'a1',
      name: 'Tea',
    });
  });
});
