import { describe, expect, it } from 'vitest';
import { parseSignInSearch } from './search';

describe('parseSignInSearch', () => {
  it('knows the notice after deleting the account', () => {
    expect(parseSignInSearch({ hinweis: 'geloescht' }).hinweis).toBe('geloescht');
    expect(parseSignInSearch({ hinweis: 'unbekannt' }).hinweis).toBeUndefined();
  });
});
