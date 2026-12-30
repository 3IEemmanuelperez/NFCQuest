import { describe, expect, it } from 'vitest';
import {
  aDecouvrir,
  avantDe,
  ECART,
  etatDeDepart,
  genererSysteme,
  graineDe,
  maisonDe,
  stationProche,
  MAT_STATION,
  peutSePoserSur,
  plusProche,
  vitesse,
  vitesseMax,
  voler,
} from '../src/domaine/espace';
import { genererMonde } from '../src/ui/monde';

const sys = genererSysteme(graineDe('donjon-essai'), 'Essai', genererMonde);

describe('6.84 · l’espace', () => {
  it('un système de 5 à 9 planètes, notre monde tellurique en tête, toujours le même pour un même donjon', () => {
    const planetes = sys.corps.filter((c) => !c.parent);
    expect(planetes.length).toBeGreaterThanOrEqual(5);
    expect(planetes.length).toBeLessThanOrEqual(9);
    const m = maisonDe(sys);
    expect(m.nom).toBe('Essai');
    expect(m.sorte).toBe('tellurique');
    expect(JSON.stringify(genererSysteme(graineDe('donjon-essai'), 'Essai', genererMonde).corps.map((c) => [c.nom, c.pos]))).toBe(JSON.stringify(sys.corps.map((c) => [c.nom, c.pos])));
  });

  it('on ne se pose pas sur une géante gazeuse ; tout près d’une tellurique, si', () => {
    for (const c of sys.corps) {
      const pres: [number, number, number] = [c.pos[0] + c.rayon * 1.5, c.pos[1], c.pos[2]];
      expect(peutSePoserSur(c, pres)).toBe(c.sorte !== 'gazeuse');
      expect(peutSePoserSur(c, [c.pos[0] + c.rayon * 40, c.pos[1], c.pos[2]])).toBe(false);
    }
  });

  it('la durée choisie (1 à 20 min) règle la vitesse, qui baisse près des astres', () => {
    expect(vitesseMax(1)).toBeCloseTo(ECART / 60);
    expect(vitesseMax(20)).toBeCloseTo(ECART / 1200);
    // 6.115 : jusqu'à 8 h.
    expect(vitesseMax(480)).toBeCloseTo(ECART / 28800);
    expect(vitesseMax(600)).toBeCloseTo(ECART / 28800);
    expect(vitesse(10, 5, 100000)).toBeGreaterThan(vitesse(10, 5, 50));
    expect(vitesse(0, 5, 100000)).toBe(0);
  });

  it('au départ, on est près de notre monde, qu’on connaît déjà ; en volant, on n’entre jamais dans un astre', () => {
    const e0 = etatDeDepart(sys, 'questerprise');
    expect(e0.actif).toBe(true);
    expect(plusProche(sys, e0.pos).corps.maison).toBe(true);
    expect(e0.decouvertes).toEqual([maisonDe(sys).id]);
    // Plein gaz, droit sur notre monde, pendant dix minutes.
    const m = maisonDe(sys);
    const d = [m.pos[0] - e0.pos[0], m.pos[1] - e0.pos[1], m.pos[2] - e0.pos[2]];
    let e = { ...e0, gaz: 10, duree: 1, cap: Math.atan2(d[2]!, d[0]!), site: Math.atan2(d[1]!, Math.hypot(d[0]!, d[2]!)) };
    for (let i = 0; i < 600; i++) e = voler(e, sys, 1, { cap: 0, site: 0 }, m.pos);
    expect(Math.hypot(e.pos[0] - m.pos[0], e.pos[1] - m.pos[1], e.pos[2] - m.pos[2])).toBeGreaterThan(m.rayon);
    expect(avantDe(0, 0)).toEqual([1, 0, 0]);
  });

  it('on découvre un astre en s’en approchant', () => {
    const autre = sys.corps.find((c) => !c.maison && !c.parent)!;
    const e = { pos: [autre.pos[0] + autre.rayon * 3, autre.pos[1], autre.pos[2]] as [number, number, number], decouvertes: [] as string[] };
    expect(aDecouvrir(sys, e).map((c) => c.id)).toContain(autre.id);
  });

  it('6.91 : une station dans chaque système, son port au bout du mât, près d’une planète où se poser', () => {
    const st = sys.stations[0]!;
    expect(st.nom.length).toBeGreaterThan(0);
    expect(Math.hypot(st.port[0] - st.pos[0], st.port[1] - st.pos[1], st.port[2] - st.pos[2])).toBeCloseTo(MAT_STATION, 5);
    const m = maisonDe(sys);
    expect(Math.hypot(st.pos[0] - m.pos[0], st.pos[2] - m.pos[2])).toBeLessThan(m.rayon * 6 + 400);
  });

  it('6.95 : une station près de chaque planète (pas des lunes), chacune son nom ; la première ne change pas', () => {
    const planetes = sys.corps.filter((c) => !c.parent);
    expect(sys.stations).toHaveLength(planetes.length);
    expect(new Set(sys.stations.map((s) => s.nom)).size).toBe(sys.stations.length);
    expect(new Set(sys.stations.map((s) => s.id)).size).toBe(sys.stations.length);
    for (const st of sys.stations) {
      const c = sys.corps.find((x) => x.id === st.autour)!;
      expect(c.parent).toBeUndefined();
      const d = Math.hypot(st.pos[0] - c.pos[0], st.pos[1] - c.pos[1], st.pos[2] - c.pos[2]);
      expect(d).toBeGreaterThan(c.rayon * 2.7);
      expect(d).toBeLessThan(c.rayon * 6 + 400);
    }
    expect(sys.stations[0]!.id).toMatch(/station$/);
    const st = sys.stations[3]!;
    expect(stationProche(sys, st.pos)?.station.id).toBe(st.id);
  });
});
