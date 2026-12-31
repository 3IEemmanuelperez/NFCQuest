import { describe, expect, it } from 'vitest';
import {
  allureMarche,
  altitudeSentier,
  BASE_MONTAGNE,
  DUREES_MONTAGNE,
  geoMontagne,
  HAUTE_MONTAGNE,
  heureMontagne,
  heureSuivante,
  hauteurMontagne,
  issueDanger,
  meteoAltitude,
  meteoVallee,
  nouvelleMontagne,
  RALENTI_ALTITUDE,
  sentierV,
  zoneMontagne,
} from '../src/domaine/montagne';
import { solMontagne, troncon, TRONCON } from '../src/ui/montagne3d';
import { EAU } from '../src/domaine/nature';

describe('6.121 : le donjon Montagne', () => {
  it('la montée prend le temps choisi, ralentie de 20 % dans le dernier tiers', () => {
    for (const d of DUREES_MONTAGNE) {
      const g = geoMontagne(42, d);
      const bas = (g.L * HAUTE_MONTAGNE) / allureMarche(g, 0);
      const haut = (g.L * (1 - HAUTE_MONTAGNE)) / allureMarche(g, g.L * 0.9);
      expect((bas + haut) / 3600).toBeCloseTo(d, 5);
      expect(allureMarche(g, g.L * 0.9)).toBeCloseTo(allureMarche(g, 0) * RALENTI_ALTITUDE, 8);
      // Épuisé : deux fois moins vite.
      expect(allureMarche(g, 0, 0)).toBeCloseTo(allureMarche(g, 0) / 2, 8);
    }
  });

  it('le sentier monte sans jamais redescendre, de la plaine au sommet, et reste praticable', () => {
    const g = geoMontagne(7, 6);
    expect(altitudeSentier(g, 0)).toBeCloseTo(BASE_MONTAGNE, 5);
    expect(altitudeSentier(g, g.L)).toBeCloseTo(g.sommet, 5);
    let avant = altitudeSentier(g, 0);
    for (let u = 20; u <= g.L; u += 20) {
      const a = altitudeSentier(g, u);
      expect(a).toBeGreaterThanOrEqual(avant - 1e-9);
      // Sur le sentier, le relief est celui du sentier ; et la pente reste celle d'un sentier.
      expect(hauteurMontagne(g, u, sentierV(g, u))).toBeCloseTo(a, 6);
      expect((a - avant) / 20).toBeLessThan(0.45);
      avant = a;
    }
  });

  it('le tronçon : la Nature du moteur, et le sol posé exactement sur ses triangles', () => {
    const g = geoMontagne(3, 3);
    const tr = troncon(g, 5000, sentierV(g, 5000), 2100, false);
    expect(tr.nat.hm).toHaveLength(TRONCON.n * TRONCON.nh);
    expect(tr.u0 % 20).toBe(0);
    expect(tr.v0 % 20).toBe(0);
    for (const [i, j] of [
      [10, 10],
      [100, 64],
      [200, 120],
    ] as const)
      expect(solMontagne(tr.nat, i * TRONCON.pas, j * TRONCON.pas)).toBeCloseTo(tr.nat.hm[j * TRONCON.n + i]! - EAU, 6);
    // Recentré ailleurs, la montagne est la même (le monde est continu).
    const tr2 = troncon(g, 5400, sentierV(g, 5400), 2100, false);
    const u = 5300;
    const v = Math.round(sentierV(g, u) / 10) * 10;
    expect(solMontagne(tr.nat, u - tr.u0, v - tr.v0)).toBeCloseTo(solMontagne(tr2.nat, u - tr2.u0, v - tr2.v0), 6);
  });

  it('les zones, de la plaine au sommet', () => {
    const g = geoMontagne(1, 3);
    expect(zoneMontagne(g, 0, BASE_MONTAGNE, 3100)).toBe('plaine');
    expect(zoneMontagne(g, g.L * 0.3, 1400, 3100)).toBe('foret');
    expect(zoneMontagne(g, g.L * 0.6, 2300, 3100)).toBe('alpage');
    expect(zoneMontagne(g, g.L * 0.8, 2800, 3100)).toBe('pierrier');
    expect(zoneMontagne(g, g.L * 0.8, 2800, 2100)).toBe('neiges');
    expect(zoneMontagne(g, g.L * 0.92, 3200, 3100)).toBe('crete');
    expect(zoneMontagne(g, g.L, 3350, 3100)).toBe('sommet');
  });

  it('la météo : la sienne, qui change de demi-heure en demi-heure, et que l\'altitude transforme', () => {
    const debut = '2026-07-15T08:00:00.000Z';
    const t0 = Date.parse(debut);
    expect(meteoVallee(5, debut, 'ete', t0 + 1000)).toEqual(meteoVallee(5, debut, 'ete', t0 + 1000));
    const types = new Set(Array.from({ length: 48 }, (_, i) => meteoVallee(5, debut, 'ete', t0 + i * 30 * 60000).type));
    expect(types.size).toBeGreaterThan(1);
    // Plus haut, plus froid et plus venteux.
    const bas = meteoAltitude('clair', 'stable', 'ete', 700, 1, 0);
    const haut = meteoAltitude('clair', 'stable', 'ete', 3700, 1, 0);
    expect(haut.temperature).toBeLessThan(bas.temperature - 15);
    expect(haut.vent).toBeGreaterThan(bas.vent);
    // La pluie de la vallée tombe en neige là-haut.
    expect(meteoAltitude('pluie', 'stable', 'automne', 3600, 1, 0).type).toBe('neige');
    // Dans le nuage : la brume ; au-dessus du brouillard de la vallée : le soleil, et la mer de nuages.
    const nuage = meteoAltitude('couvert', 'stable', 'ete', 2000, 1, 0);
    expect(nuage.dansLeNuage).toBe(true);
    expect(nuage.visibilite).toBeLessThan(500);
    const dessus = meteoAltitude('brouillard', 'stable', 'hiver', 2500, 1, 0);
    expect(dessus.type).toBe('clair');
    expect(dessus.merDeNuages).toBeGreaterThan(BASE_MONTAGNE);
  });

  it("l'Aventure : la voie prudente coûte un peu ; la hardie, rien ou beaucoup", () => {
    expect(issueDanger('prudent', 0.9)).toEqual({ perte: 10, reussi: true });
    expect(issueDanger('hardi', 0.1)).toEqual({ perte: 0, reussi: true });
    expect(issueDanger('hardi', 0.9)).toEqual({ perte: 30, reussi: false });
    const m = nouvelleMontagne(9, 1, 'aventure', new Date('2026-07-15T08:00:00Z'));
    expect(m.energie).toBe(100);
    expect(m.prochainDanger).toBeGreaterThanOrEqual(360);
    expect(m.u).toBe(0);
  });

  it("fixe l'heure du départ : l'horloge de la montagne avance, et le bouton 🕐 fait le tour", () => {
    const m = nouvelleMontagne(7, 1, 'enchanteresse', new Date(), 22);
    expect(heureMontagne(m)).toBe(22);
    expect(heureMontagne({ ...m, horloge: 3 * 3600 })).toBe(1);
    expect(heureMontagne(nouvelleMontagne(7, 1, 'enchanteresse'))).toBeUndefined();
    let h: number | undefined;
    const vues: (number | undefined)[] = [];
    for (let k = 0; k < 7; k++) vues.push((h = heureSuivante(h)));
    expect(vues).toEqual([6, 9, 12, 15, 18, 22, undefined]);
  });
});
