import { describe, expect, it } from 'vitest';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';

describe('6.43 · le mode veilleuse', () => {
  it('est décoché par défaut', () => {
    expect(REGLAGES_DEFAUT.veilleuse).toBe(false);
  });
});
