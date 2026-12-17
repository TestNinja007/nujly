import { describe, expect, it } from 'vitest';
import { initials } from './initials';

describe('the account button', () => {
  it('shows the first letters of the first and last names', () => {
    expect(initials('Ada Mercer', 'ada@example.com')).toBe('AM');
    expect(initials('Ada Byron King Lovelace', 'ada@example.com')).toBe('AL');
  });

  it('shows one letter for one name', () => {
    expect(initials('ada', 'ada@example.com')).toBe('A');
  });

  it('falls back to the address', () => {
    expect(initials('   ', 'user-one@example.com')).toBe('U');
  });

  it('keeps a letter whole when it is more than one code unit', () => {
    expect(initials('Élodie 𝒜rden', 'e@example.com')).toBe('É𝒜');
  });
});
