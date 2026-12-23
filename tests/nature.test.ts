// 6.57 : le donjon Nature : le relief, les points A et B, la marche.
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  angleDuFeu,
  distanceAuFeu,
  distancesNature,
  EAU,
  genererRelief,
  hauteurEn,
  hauteursVersCsv,
  lireHauteurs,
  marcher,
  nouvelleNature,
  obstacleEn,
  ROC,
  type Nature,
} from '../src/domaine/nature';

describe('6.57 · le relief', () => {
  it('diamant-carré : n × n valeurs de 0 à 255, toute la gamme, et un relief différent à chaque graine', () => {
    const a = genererRelief(65, hasardAGraine(1));
    expect(a).toHaveLength(65 * 65);
    expect(Math.min(...a)).toBe(0);
    expect(Math.max(...a)).toBe(255);
    expect(genererRelief(65, hasardAGraine(2))).not.toEqual(a);
    expect(genererRelief(65, hasardAGraine(1))).toEqual(a);
  });

  it('lit les CSV des deux formes (n lignes de n valeurs, ou une valeur par ligne), bornés à 0–255', () => {
    const vals = Array.from({ length: 100 }, (_, i) => i * 3);
    const lignes = Array.from({ length: 10 }, (_, y) => vals.slice(y * 10, y * 10 + 10).join(',')).join('\n');
    expect(lireHauteurs(lignes)).toEqual({ n: 10, hm: vals.map((v) => Math.min(255, v)) });
    expect(lireHauteurs(vals.join(',\n')).n).toBe(10);
    expect(() => lireHauteurs('1,2,3')).toThrow();
    const rt = lireHauteurs(hauteursVersCsv({ n: 10, hm: vals.map((v) => Math.min(255, v)) }));
    expect(rt.n).toBe(10);
  });

  it('la hauteur entre quatre cases est interpolée', () => {
    const hm = [0, 100, 100, 200];
    expect(hauteurEn(hm, 2, 0.5, 0.5)).toBe(100);
    expect(hauteurEn(hm, 2, 0, 0)).toBe(0);
  });
});

describe('6.57 · A et B', () => {
  it('A et B sont sur la terre ferme, loin l’un de l’autre, et B est joignable à pied depuis A', () => {
    for (let graine = 1; graine <= 8; graine++) {
      const nat = nouvelleNature(hasardAGraine(graine), 65)!;
      expect(nat, `graine ${graine}`).toBeDefined();
      expect(obstacleEn(nat.hm, nat.n, nat.a.x + 0.5, nat.a.y + 0.5)).toBeUndefined();
      expect(obstacleEn(nat.hm, nat.n, nat.b.x + 0.5, nat.b.y + 0.5)).toBeUndefined();
      const d = distancesNature(nat.hm, nat.n, nat.a);
      expect(d[nat.b.y * nat.n + nat.b.x]).toBeGreaterThanOrEqual(65 * 0.6);
      expect(distanceAuFeu(nat)).toBeGreaterThan(500);
    }
  });
});

describe('6.57 · la marche', () => {
  // Une carte plate de 20 × 20, un lac en (10, 5), un sommet en (5, 10).
  const n = 20;
  const hm = Array.from({ length: n * n }, (_, i) => (i === 5 * n + 10 ? EAU - 10 : i === 10 * n + 5 ? ROC + 10 : 120));
  const base: Nature = { n, hm, a: { x: 5, y: 5 }, b: { x: 15, y: 5 }, px: 5.5, py: 5.5, dir: 0 };

  it('un pas d’une case droit devant, un douzième de tour à gauche ou à droite', () => {
    const r = marcher(base, 'avancer');
    expect(r.pas).toBe(true);
    expect(r.nat.px).toBeCloseTo(6.5);
    expect(marcher(base, 'droite').nat.dir).toBeCloseTo(Math.PI / 6);
    expect(marcher(base, 'gauche').nat.dir).toBeCloseTo(2 * Math.PI - Math.PI / 6);
    expect(marcher(base, 'pas-droite').nat.py).toBeCloseTo(6.5);
  });

  it('l’eau, la roche et le bord arrêtent', () => {
    expect(marcher({ ...base, px: 9.5 }, 'avancer').obstacle).toBe('eau');
    expect(marcher({ ...base, px: 5.5, py: 9.5, dir: Math.PI / 2 }, 'avancer').obstacle).toBe('roc');
    expect(marcher({ ...base, px: 1.5, dir: Math.PI }, 'avancer').obstacle).toBe('bord');
  });

  it('le feu : droit devant, puis atteint', () => {
    expect(angleDuFeu(base)).toBeCloseTo(0);
    expect(angleDuFeu({ ...base, dir: Math.PI / 2 })).toBeCloseTo(-Math.PI / 2);
    const presque = { ...base, px: 13.6 };
    expect(marcher(presque, 'avancer').nat.arrive).toBe(true);
  });
});
