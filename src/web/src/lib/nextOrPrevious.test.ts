import { describe, expect, it } from 'vitest';
import { nextOrPrevious } from './nextOrPrevious';

const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('where the focus goes after a delete', () => {
  it('goes to the next one', () => {
    expect(nextOrPrevious(list, 'a')).toEqual({ id: 'b' });
    expect(nextOrPrevious(list, 'b')).toEqual({ id: 'c' });
  });

  it('goes to the one before when the last is deleted', () => {
    expect(nextOrPrevious(list, 'c')).toEqual({ id: 'b' });
  });

  it('finds nothing when the list held only that one, or not even that', () => {
    expect(nextOrPrevious([{ id: 'a' }], 'a')).toBeUndefined();
    expect(nextOrPrevious(list, 'z')).toBeUndefined();
  });
});
