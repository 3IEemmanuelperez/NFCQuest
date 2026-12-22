import { describe, expect, it } from 'vitest';
import { couches, fonteParJour, neigeAccumulee, neigeDeLaCouche, neigeDuMoment, NEIGE_PAR_JOUR, type Scene } from '../src/domaine/paysage';

describe('6.27 · la neige sur les montagnes', () => {
  it('descend d’heure en heure pendant une journée de neige', () => {
    const matin = neigeDuMoment(0, true, 7, 0.18);
    const midi = neigeDuMoment(0, true, 13, 0.18);
    const soir = neigeDuMoment(0, true, 20, 0.18);
    expect(matin).toBeGreaterThan(0);
    expect(midi).toBeGreaterThan(matin);
    expect(soir).toBeCloseTo(NEIGE_PAR_JOUR);
  });

  it('repart plus bas le lendemain s’il neige encore, puis fond lentement', () => {
    const fonte = fonteParJour('automne', 'tempere');
    const apres1 = neigeAccumulee(['neige'], fonte);
    const apres2 = neigeAccumulee(['neige', 'neige'], fonte);
    expect(apres2).toBeGreaterThan(apres1);
    const fond = neigeAccumulee(['neige', 'neige', 'clair', 'clair'], fonte);
    expect(fond).toBeLessThan(apres2);
    expect(fond).toBeGreaterThan(0);
    expect(neigeAccumulee(['neige', ...Array(10).fill('clair')], fonte)).toBe(0);
    // Plus lente au grand froid qu'en été.
    expect(fonteParJour('hiver', 'froid')).toBeLessThan(fonteParJour('ete', 'tempere'));
  });

  it('le lointain blanchit d’abord, puis la limite descend vers le premier plan', () => {
    expect(neigeDeLaCouche(0.3, 0)).toBeCloseTo(0.3);
    expect(neigeDeLaCouche(0.3, 0.9)).toBe(0);
    expect(neigeDeLaCouche(1, 1)).toBe(1);
    expect(neigeDeLaCouche(0.7, 0.5)).toBeGreaterThan(neigeDeLaCouche(0.4, 0.5));
  });

  it('plus de neige tombée, plus de couches blanchies', () => {
    const base: Scene = { graine: 7, terrain: 'montagne', climat: 'tempere', saison: 'automne', heure: 12, eau: false, camp: false };
    const blanches = (s: Scene) => couches(s).filter((c) => c.neige !== undefined).length;
    expect(blanches({ ...base, neigeTombee: 0.8 })).toBeGreaterThan(blanches(base));
  });
});
