import { describe, expect, it } from 'vitest';
import { nextOrPrevious } from './nextOrPrevious';

const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

/** Finds the button of each item still on the page, and none for the rest. */
const onPage = (ids: string) => (id: string) => (ids.includes(id) ? `button ${id}` : null);

const deleted = (...ids: string[]) => new Set(ids);

describe('where the focus goes after a delete', () => {
  it('goes to the next one', () => {
    expect(nextOrPrevious(list, 'a', deleted('a'), onPage('bcd'))).toBe('button b');
    expect(nextOrPrevious(list, 'b', deleted('b'), onPage('acd'))).toBe('button c');
  });

  it('goes to the one before when the last is deleted', () => {
    expect(nextOrPrevious(list, 'd', deleted('d'), onPage('abc'))).toBe('button c');
  });

  it('finds nothing when the list held only that one, or not even that', () => {
    expect(nextOrPrevious([{ id: 'a' }], 'a', deleted('a'), onPage(''))).toBeUndefined();
    expect(nextOrPrevious(list, 'z', deleted('z'), onPage('abcd'))).toBeUndefined();
  });

  // The dialog opened before the list was read again, so its list still holds
  // the one deleted just before.
  it('passes over one that has gone from the page', () => {
    expect(nextOrPrevious(list, 'a', deleted('a', 'b'), onPage('cd'))).toBe('button c');
    expect(nextOrPrevious(list, 'd', deleted('c', 'd'), onPage('ab'))).toBe('button b');
    expect(nextOrPrevious(list, 'c', deleted('c', 'd'), onPage('ab'))).toBe('button b');
  });

  it('passes over one that went without being deleted here', () => {
    expect(nextOrPrevious(list, 'a', deleted('a'), onPage('cd'))).toBe('button c');
  });

  it('passes over one deleted whose button is still on the page', () => {
    expect(nextOrPrevious(list, 'a', deleted('a', 'b'), onPage('abcd'))).toBe('button c');
    expect(nextOrPrevious(list, 'd', deleted('c', 'd'), onPage('abcd'))).toBe('button b');
  });

  it('finds nothing when no other is left', () => {
    const two = [{ id: 'a' }, { id: 'b' }];
    expect(nextOrPrevious(two, 'b', deleted('a', 'b'), onPage('b'))).toBeUndefined();
    expect(nextOrPrevious(two, 'b', deleted('a', 'b'), onPage('ab'))).toBeUndefined();
  });
});
