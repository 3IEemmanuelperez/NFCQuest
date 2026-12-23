import { describe, expect, it } from 'vitest';
import fr from '../data/objets-questaria.json';
import en from '../data/en/objets-questaria.json';
import es from '../data/es/objets-questaria.json';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';

describe('6.44 · la Questaberge', () => {
  it('l’anneau de la Questaberge est un objet Questaria légendaire, dans les trois langues', () => {
    for (const d of [fr, en, es]) {
      const o = d.objets.find((x) => x.id === 'l-anneau-de-la-questaberge')!;
      expect(o).toBeTruthy();
      expect(o.questaria).toBe(true);
      expect(o.sousTitre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()).toContain('legend');
      expect(o.blocs.length).toBeGreaterThanOrEqual(6);
    }
  });
  it('les remerciements en fil de fer sont décochés par défaut', () => {
    expect(REGLAGES_DEFAUT.remerciementsFil).toBe(false);
  });
});
