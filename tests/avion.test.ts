// 6.70 : l'avion (un bimoteur d'après-guerre) : dans la Nature, et en voyage.
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { nouvelleNature, pisteEn, placerAvion, placerZeppelin, presDeLAvion, PISTE } from '../src/domaine/nature';
import { arriveeAvion, ARRET_AVION, departAvion, DUREE_ARRIVEE_AVION, DUREE_DECOLLAGE_AVION, TOUCHER_AVION } from '../src/ui/voyageAvion';

describe('6.70 · l’avion dans la Nature', () => {
  it('il attend au bout d’une vraie piste, à l’écart du zeppelin', () => {
    for (const g of [3, 7, 11]) {
      let nat = nouvelleNature(hasardAGraine(g), 65)!;
      nat = { ...nat, zep: placerZeppelin(nat) };
      const av = placerAvion(nat);
      expect(av.pose).toBe(true);
      expect(pisteEn(nat, av.x, av.y, av.cap)).toBe(true);
      expect(Math.hypot(av.x - nat.zep!.x, av.y - nat.zep!.y)).toBeGreaterThanOrEqual(4);
      expect(presDeLAvion({ av, px: av.x + 1, py: av.y })).toBe(true);
      expect(presDeLAvion({ av, px: av.x + 3, py: av.y })).toBe(false);
      expect(presDeLAvion({ av: { ...av, pose: false }, px: av.x, py: av.y })).toBe(false);
    }
    expect(PISTE).toBeGreaterThan(5);
  });

  it('pas de piste dans l’eau ni hors du pays', () => {
    const nat = nouvelleNature(hasardAGraine(3), 65)!;
    expect(pisteEn(nat, 0.5, 0.5, 0)).toBe(false);
    expect(pisteEn(nat, 60, 60, 0)).toBe(false);
  });
});

describe('6.70 · l’avion en voyage', () => {
  it('le décollage : il roule au sol, puis s’élève et sort, en 12 s', () => {
    expect(DUREE_DECOLLAGE_AVION).toBe(12);
    expect(departAvion(0).h).toBe(0);
    expect(departAvion(6).h).toBe(0);
    expect(departAvion(5).x).toBeGreaterThan(departAvion(2).x);
    expect(departAvion(12).h).toBeGreaterThan(1);
    expect(departAvion(1).tangage).toBeGreaterThan(0.15);
  });

  it('l’arrivée : il touche à 12 s, roule, s’arrête à 16 s', () => {
    expect(DUREE_ARRIVEE_AVION).toBeGreaterThan(ARRET_AVION);
    expect(arriveeAvion(0).h).toBe(1);
    expect(arriveeAvion(TOUCHER_AVION).h).toBe(0);
    expect(arriveeAvion(11).h).toBeGreaterThan(0);
    let x = -1;
    for (let u = 0; u <= 20; u += 0.25) {
      const a = arriveeAvion(u);
      expect(a.x).toBeGreaterThanOrEqual(x - 1e-9);
      x = a.x;
    }
    expect(arriveeAvion(ARRET_AVION).x).toBeCloseTo(arriveeAvion(20).x, 9);
    expect(arriveeAvion(ARRET_AVION).vitesse).toBeCloseTo(0, 9);
  });
});
