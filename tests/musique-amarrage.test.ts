// 6.94 : Le Printemps de Vivaldi, pour l'amarrage aux stations.
import { describe, expect, it } from 'vitest';
import { CADENCE, composerPrintemps, DUREE_PRINTEMPS, MELODIE_PRINTEMPS, tierceDessous } from '../src/domaine/melodie';
import { reglages } from '../src/domaine/reglages';

describe('La musique de l’amarrage (6.94)', () => {
  it('le ritornello : une levée, sept mesures et l’accord final ; environ vingt secondes', () => {
    const temps = MELODIE_PRINTEMPS.reduce((s, [, d]) => s + d, 0);
    expect((temps - 1) % 4).toBe(0);
    expect(DUREE_PRINTEMPS).toBeGreaterThan(14);
    expect(DUREE_PRINTEMPS).toBeLessThan(25);
    // L'écho est piano, l'énoncé forte.
    expect(MELODIE_PRINTEMPS[1]![2]).toBe(1);
    expect(MELODIE_PRINTEMPS.some(([, , f]) => f > 0 && f < 0.5)).toBe(true);
  });

  it('les seconds violons à la tierce, dans la gamme de mi majeur', () => {
    expect(tierceDessous('G#5')).toBe('E5');
    expect(tierceDessous('B5')).toBe('G#5');
    expect(tierceDessous('E5')).toBe('C#5');
    expect(tierceDessous('D#5')).toBe('B4');
    expect(tierceDessous('B4')).toBe('G#4');
  });

  it('se compose sans fausse note (pas de NaN), la crête à 0,8', async () => {
    const s = await composerPrintemps();
    expect(s.gauche.length / CADENCE).toBeGreaterThan(DUREE_PRINTEMPS);
    let crete = 0;
    for (const voie of [s.gauche, s.droite])
      for (const v of voie) {
        if (!Number.isFinite(v)) throw new Error('NaN');
        crete = Math.max(crete, Math.abs(v));
      }
    expect(crete).toBeCloseTo(0.8, 3);
  }, 30_000);

  it('un réglage, coché par défaut', () => {
    expect(reglages().musiqueAmarrage).toBe(true);
  });
});
