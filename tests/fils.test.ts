import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { proposerEvolutions, remplir, surpriseFil } from '../src/domaine/fils';

describe('fils : propositions', () => {
  it('3 propositions : complication, aide, révélation, sans accolades restantes', () => {
    const p = proposerEvolutions({ pnjs: ['Rosie'], lieux: ["L'Oie Grise"] }, hasardAGraine(1));
    expect(p.map((x) => x.sorte)).toEqual(['complication', 'aide', 'revelation']);
    for (const x of p) expect(x.texte).not.toMatch(/[{}]/);
  });
  it('sans PNJ ni lieu liés, des mots génériques', () => {
    expect(remplir('{pnj} attend à {lieu}.', { pnjs: [], lieux: [] }, hasardAGraine(1))).toBe(
      "quelqu'un attend à un lieu proche.",
    );
  });
  it('la surprise est une rumeur ou un message', () => {
    expect(['rumeur', 'message']).toContain(surpriseFil({ pnjs: [], lieux: [] }, hasardAGraine(2)).sorte);
  });
});
