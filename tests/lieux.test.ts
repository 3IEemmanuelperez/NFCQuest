import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { cleNom, proposerAmbiance, surpriseAmbiance, texteAmbiance, TYPES_LIEU } from '../src/domaine/lieux';

describe('ambiance des lieux', () => {
  it('3 propositions : une odeur, un son, un élément étrange, pour chaque type', () => {
    for (const t of TYPES_LIEU) {
      const p = proposerAmbiance(t, hasardAGraine(3));
      expect(p.map((d) => d.sorte)).toEqual(['odeur', 'son', 'etrange']);
    }
  });
  it('la surprise donne parfois « quelque chose cloche »', () => {
    const h = hasardAGraine(8);
    const sortes = new Set(Array.from({ length: 200 }, () => surpriseAmbiance('auberge', h).sorte));
    expect(sortes.has('cloche')).toBe(true);
    expect(sortes.has('odeur')).toBe(true);
  });
  it('texte de journal', () => {
    expect(texteAmbiance({ sorte: 'son', texte: 'un luth' })).toBe('Son : un luth');
  });
  it('les noms se comparent sans accents ni ponctuation', () => {
    expect(cleNom('Gué-du-Loup')).toBe(cleNom('gue du loup'));
  });
});
