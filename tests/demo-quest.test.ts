import { describe, expect, it } from 'vitest';
import { BARRES_RASTER, bandeDemo, PALETTE_8BITS, positionScroll, VITESSE_SCROLL } from '../src/domaine/demoQuest';
import { montageDepuisSauvegarde, montageVersSauvegarde, nouveauMontage, nouveauPlan } from '../src/domaine/montage';

describe('6.35 · le Démo Quest effect', () => {
  it('les barres montent vers le blanc et redescendent, dans les seize couleurs', () => {
    const couleurs = new Set<string>(Object.values(PALETTE_8BITS));
    expect(Object.keys(PALETTE_8BITS)).toHaveLength(16);
    for (const b of BARRES_RASTER) {
      expect(b[Math.floor(b.length / 2)]).toBe(PALETTE_8BITS.blanc);
      expect([...b].reverse()).toEqual(b);
      b.forEach((c) => expect(couleurs.has(c as never)).toBe(true));
    }
  });
  it('les bordures font 13 % du grand côté, au moins 48 px', () => {
    expect(bandeDemo(720, 720).haut).toBe(94);
    expect(bandeDemo(390, 844).haut).toBe(110);
    expect(bandeDemo(100, 100).haut).toBe(48);
    expect(bandeDemo(720, 720).px).toBeGreaterThanOrEqual(2);
  });
  it('le texte défile, puis reprend au début', () => {
    expect(positionScroll(0, 500, 3)).toBe(0);
    expect(positionScroll(1, 500, 3)).toBe(VITESSE_SCROLL * 3);
    expect(positionScroll(100, 500, 3)).toBeLessThan(500);
    expect(positionScroll(5, 0, 3)).toBe(0);
  });
  it('le filtre et son texte partent dans la sauvegarde', () => {
    const p = { ...nouveauPlan({ famille: 'creature', cibleId: 'ogre', nom: 'Ogre' } as any, false), filtre: 'demo' as const, scroll: 'SALUT !' };
    const m = { ...nouveauMontage('Démo'), plans: [p] };
    const r = montageDepuisSauvegarde(JSON.parse(JSON.stringify(montageVersSauvegarde(m))));
    expect(r.plans[0]).toMatchObject({ filtre: 'demo', scroll: 'SALUT !' });
  });
});
