import { describe, expect, it } from 'vitest';
import { combienDe, hauteurNuage, planNuages, poulsAstre, souffle, teinteHaloSoleil, vitesseNuage } from '../src/domaine/ciel';

describe('6.23 · le ciel vivant', () => {
  it('le halo du soleil : blanc le matin, jaune à midi, orangé le soir, braise au couchant', () => {
    const ciel: [number, number, number] = [140, 185, 225];
    const matin = teinteHaloSoleil(0.12, 0.4, ciel);
    const midi = teinteHaloSoleil(0.5, 1, ciel);
    const soir = teinteHaloSoleil(0.85, 0.45, ciel);
    const couchant = teinteHaloSoleil(0.97, 0.05, ciel);
    // Le bleu (3e composante) baisse du matin au soir : du blanc vers l'orange.
    expect(matin[2]).toBeGreaterThan(midi[2]);
    expect(midi[2]).toBeGreaterThan(soir[2]);
    // Le vert baisse aussi jusqu'à la braise du couchant.
    expect(soir[1]).toBeGreaterThan(couchant[1]);
  });

  it('deux jours, deux souffles ; un même jour, le même', () => {
    const a = poulsAstre(1234, 'soleil');
    expect(poulsAstre(1234, 'soleil')).toEqual(a);
    const autres = Array.from({ length: 20 }, (_, i) => poulsAstre(i * 7919, 'soleil').periode.toFixed(2));
    expect(new Set(autres).size).toBeGreaterThan(10);
    // La lune respire plus lentement que le soleil, et seule la lune peut être blafarde.
    for (let g = 0; g < 50; g++) {
      expect(poulsAstre(g, 'lune').periode).toBeGreaterThanOrEqual(5);
      expect(poulsAstre(g, 'soleil').blafarde).toBe(false);
      expect(poulsAstre(g, 'lune').rayons).toBe(false);
    }
  });

  it('le souffle va de 0 à 1 et revient', () => {
    const p = poulsAstre(42, 'soleil');
    const v = Array.from({ length: 200 }, (_, i) => souffle(p, (i * p.periode) / 50));
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...v)).toBeLessThanOrEqual(1);
    expect(Math.max(...v) - Math.min(...v)).toBeGreaterThan(0.6);
  });

  it('des nuages nombreux mais pas un plafond, et lents à traverser le ciel', () => {
    const clair = planNuages('clair');
    expect(combienDe(clair.cumulus, 400)).toBe(8);
    expect(combienDe(clair.cumulus, 2000)).toBe(combienDe(clair.cumulus, 720));
    expect(combienDe(0, 400)).toBe(0);
    // Au premier plan, un nuage met plus de deux minutes à traverser un bandeau de 350 px.
    expect(350 / vitesseNuage(clair, 1)).toBeGreaterThan(120);
    // Le vent les presse.
    expect(vitesseNuage(planNuages('vent'), 1)).toBeGreaterThan(vitesseNuage(clair, 1) * 2);
    // Les lointains plus bas que les proches.
    expect(hauteurNuage(0, 0.5)).toBeGreaterThan(hauteurNuage(1, 0.5));
  });
});
