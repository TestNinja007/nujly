import { describe, expect, it } from 'vitest';
import { RECENT_LIMIT, parsePicks, withPick, type Pick } from './recent';

const pick = (id: string, kind: Pick['kind'] = 'alarm'): Pick => ({ kind, id, name: id });

describe('recent picks', () => {
  it('puts the newest first', () => {
    expect(withPick([pick('a'), pick('b')], pick('c')).map((item) => item.id)).toEqual([
      'c',
      'a',
      'b',
    ]);
  });

  it('keeps each thing once, moving it to the front when picked again', () => {
    expect(withPick([pick('a'), pick('b')], pick('b')).map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('tells an alarm from a group with the same id', () => {
    expect(withPick([pick('a')], pick('a', 'group'))).toHaveLength(2);
  });

  it(`keeps no more than ${RECENT_LIMIT}`, () => {
    let list: Pick[] = [];
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) list = withPick(list, pick(id));
    expect(list.map((item) => item.id)).toEqual(['f', 'e', 'd', 'c', 'b']);
  });

  it('ignores what it cannot read', () => {
    expect(parsePicks(null)).toEqual([]);
    expect(parsePicks('not json')).toEqual([]);
    expect(parsePicks('{"kind":"alarm"}')).toEqual([]);
    expect(parsePicks(JSON.stringify([pick('a'), { kind: 'planet', id: 'x', name: 'x' }]))).toEqual(
      [pick('a')],
    );
  });
});
