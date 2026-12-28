import { describe, expect, it } from 'vitest';
import { parseBoot } from './boot';

describe('parseBoot', () => {
  it('reads what the server wrote', () => {
    expect(parseBoot('{"demoMode":true,"registrationOpen":false}')).toEqual({
      demoMode: true,
      registrationOpen: false,
    });
  });

  it('keeps the shared account only when it has an address and a password', () => {
    expect(
      parseBoot('{"demoMode":true,"demoAccount":{"email":"a@example.com","password":"p"}}'),
    ).toEqual({ demoMode: true, demoAccount: { email: 'a@example.com', password: 'p' } });
    expect(parseBoot('{"demoMode":true,"demoAccount":{"email":"a@example.com"}}')).toEqual({
      demoMode: true,
    });
  });

  it('leaves out a flag that is not true or false, rather than guess', () => {
    expect(parseBoot('{"demoMode":"yes","registrationOpen":1}')).toEqual({});
  });

  it('is null when there is nothing, or nothing readable', () => {
    for (const text of [null, undefined, '', 'not json', '42', 'null']) {
      expect(parseBoot(text), String(text)).toBeNull();
    }
  });
});
