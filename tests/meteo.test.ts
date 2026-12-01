import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  CLIMATS,
  coherente,
  effetsRegles,
  proposerMeteos,
  REGLES,
  SAISONS,
  saisonDuJour,
  saisonReelle,
  surpriseMeteo,
  tirerMeteo,
  type Meteo,
} from '../src/domaine/meteo';

describe('calendrier', () => {
  it('la saison avance tous les 91 jours de quête', () => {
    expect(saisonDuJour('automne', 1)).toBe('automne');
    expect(saisonDuJour('automne', 91)).toBe('automne');
    expect(saisonDuJour('automne', 92)).toBe('hiver');
    expect(saisonDuJour('hiver', 92)).toBe('printemps');
  });
  it('la saison réelle sert de valeur par défaut', () => {
    expect(saisonReelle(new Date(2026, 11, 1))).toBe('hiver');
    expect(saisonReelle(new Date(2026, 6, 14))).toBe('ete');
  });
});

describe('tirage', () => {
  it('toujours cohérent, pour tous les climats et saisons (2 000 jours chacun)', () => {
    for (const c of CLIMATS) {
      for (const s of SAISONS) {
        const h = hasardAGraine(42);
        let veille: Meteo | undefined;
        for (let i = 0; i < 2000; i++) {
          const m = tirerMeteo(c, s, veille, h);
          expect(m.temperature).toBeGreaterThanOrEqual(0);
          expect(m.temperature).toBeLessThanOrEqual(5);
          if (m.type === 'neige') expect(m.temperature).toBeLessThanOrEqual(1);
          if (m.type === 'canicule') expect(m.temperature).toBe(5);
          if (m.type === 'orage') expect(m.temperature).toBeGreaterThanOrEqual(2);
          veille = m;
        }
      }
    }
  });

  it('jamais de neige en été tempéré, ni dans le désert', () => {
    const h = hasardAGraine(7);
    for (let i = 0; i < 2000; i++) {
      expect(tirerMeteo('tempere', 'ete', undefined, h).type).not.toBe('neige');
      expect(tirerMeteo('aride', 'hiver', undefined, h).type).not.toBe('neige');
    }
  });

  it('la météo dure : le temps de la veille revient souvent', () => {
    const h = hasardAGraine(3);
    const veille: Meteo = { type: 'brouillard', temperature: 2 };
    let identiques = 0;
    for (let i = 0; i < 1000; i++) if (tirerMeteo('tempere', 'automne', veille, h).type === 'brouillard') identiques++;
    expect(identiques).toBeGreaterThan(450); // ~50 % de persistance + les tirages normaux
  });

  it('la température ne s’écarte pas de plus d’un cran de la normale', () => {
    const h = hasardAGraine(9);
    let veille: Meteo | undefined;
    for (let i = 0; i < 1000; i++) {
      const m = tirerMeteo('tempere', 'hiver', veille, h); // normale : froid (1)
      expect(m.temperature).toBeLessThanOrEqual(2);
      veille = m;
    }
  });

  it('même graine, même météo', () => {
    expect(tirerMeteo('froid', 'hiver', undefined, hasardAGraine(5))).toEqual(
      tirerMeteo('froid', 'hiver', undefined, hasardAGraine(5)),
    );
  });

  it('cohérence : pluie glaciale devient neige, canicule force le brûlant', () => {
    expect(coherente({ type: 'pluie', temperature: 0 }, 'froid', 'hiver').type).toBe('neige');
    expect(coherente({ type: 'canicule', temperature: 3 }, 'aride', 'ete').temperature).toBe(5);
  });
});

describe('propositions et surprise', () => {
  it('3 propositions de types différents, chacune avec un présage', () => {
    const p = proposerMeteos('tempere', 'automne', undefined, hasardAGraine(1));
    expect(p).toHaveLength(3);
    expect(new Set(p.map((x) => x.meteo.type)).size).toBe(3);
    for (const x of p) expect(x.texte.length).toBeGreaterThan(10);
  });
  it('la surprise donne une météo et un texte', () => {
    const s = surpriseMeteo('tropical', 'ete', undefined, hasardAGraine(2));
    expect(s.texte.length).toBeGreaterThan(10);
  });
});

describe('rappels de règles D&D 2024', () => {
  it('froid extrême à glacial, chaleur extrême à brûlant', () => {
    expect(effetsRegles({ type: 'neige', temperature: 0 }, 'froid')).toContain(REGLES.froid);
    expect(effetsRegles({ type: 'canicule', temperature: 5 }, 'aride')).toContain(REGLES.chaleur);
  });
  it('orage : fortes précipitations et vent fort', () => {
    expect(effetsRegles({ type: 'orage', temperature: 3 }, 'tempere')).toEqual([REGLES.precipitations, REGLES.vent]);
  });
  it('vent fort dans le désert : tempête de sable', () => {
    expect(effetsRegles({ type: 'vent', temperature: 4 }, 'aride')).toEqual([REGLES.vent, REGLES.sable]);
  });
  it('ciel clair et doux : aucun rappel', () => {
    expect(effetsRegles({ type: 'clair', temperature: 3 }, 'tempere')).toEqual([]);
  });
});
