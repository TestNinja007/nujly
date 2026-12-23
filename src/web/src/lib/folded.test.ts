import { describe, expect, it } from 'vitest';
import { foldedCards, parseFolded } from './folded';

describe('what is folded', () => {
  it('is nothing until something is folded', () => {
    expect(parseFolded(null)).toEqual([]);
  });

  it('is read each once', () => {
    expect(parseFolded('["b","a","b"]')).toEqual(['b', 'a']);
  });

  it('ignores anything but a list of names', () => {
    expect(parseFolded('{"running":true}')).toEqual([]);
    expect(parseFolded('not json')).toEqual([]);
    expect(parseFolded('["running",3,null]')).toEqual(['running']);
  });
});

describe('the folded cards', () => {
  it('are read in the dashboard’s order', () => {
    expect(foldedCards('["upNext","running"]')).toEqual(['running', 'upNext']);
  });

  it('ignore a name an older version wrote', () => {
    expect(foldedCards('["clock"]')).toEqual([]);
  });
});
