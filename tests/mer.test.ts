// 6.57 : le donjon Mer : le fond, les algues, la nage.
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { genererFond, nager, nouvelleMer, profondeur, PROFONDEUR_MAX, PROFONDEUR_MIN, RECIF } from '../src/domaine/mer';

describe('6.57 · la mer', () => {
  it('un fond de sable surtout, quelques récifs, différent à chaque graine', () => {
    const f = genererFond(65, hasardAGraine(3));
    expect(f).toHaveLength(65 * 65);
    const recifs = f.filter((v) => v >= RECIF).length;
    expect(recifs).toBeGreaterThan(0);
    expect(recifs).toBeLessThan(f.length * 0.35);
    expect(genererFond(65, hasardAGraine(4))).not.toEqual(f);
  });

  it('on descend au milieu ; des algues poussent ; la profondeur reste entre 6 et 46 m', () => {
    const m = nouvelleMer(hasardAGraine(5), 129);
    expect([m.px, m.py]).toEqual([64.5, 64.5]);
    expect(m.algues.length).toBeGreaterThan(30);
    const p = profondeur(m);
    expect(p).toBeGreaterThanOrEqual(PROFONDEUR_MIN);
    expect(p).toBeLessThanOrEqual(PROFONDEUR_MAX);
  });

  it('on va où l’on veut ; seul le bord arrête', () => {
    const m = { ...nouvelleMer(hasardAGraine(6), 65), px: 32.5, py: 32.5, dir: 0 };
    const r = nager(m, 'avancer');
    expect(r.bord).toBe(false);
    expect(r.mer.px).toBeCloseTo(33.5);
    expect(nager({ ...m, px: 63 }, 'avancer').bord).toBe(true);
    expect(nager(m, 'droite').mer.dir).toBeCloseTo(Math.PI / 6);
  });
});
