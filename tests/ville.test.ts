import { describe, expect, it } from 'vitest';
import {
  bouger,
  caseEn,
  distances,
  dureeLisible,
  estMur,
  genererQuartier,
  grilleVilleVide,
  lireCsv,
  nommerBatiments,
  nouveauDonjon,
  payer,
  porteDevant,
  tarifDe,
  TAILLES_VILLE,
  versCsv,
  type Case,
} from '../src/domaine/donjon';
import { MOYENS } from '../src/domaine/voyage';

const graine = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

describe('6.50 : le donjon urbain', () => {
  it('un quartier au hasard : trois tailles, un seul plan, tout trottoir joignable', () => {
    for (const n of TAILLES_VILLE) {
      const q = genererQuartier(n, graine(n));
      expect(q.cases).toHaveLength(n * n);
      expect(q.portes.length).toBeGreaterThan(0);
      for (const c of 'VXZBDUG') expect(q.cases).toContain(c);
      const d = q.cases.indexOf('D');
      const dist = distances(q, d % n, Math.floor(d / n));
      const libres = [...q.cases].flatMap((c, i) => (estMur(c as Case) ? [] : [i]));
      expect(libres.every((i) => dist[i]! >= 0)).toBe(true);
      // Les bords : des façades.
      for (let k = 0; k < n; k++) expect('BQJA').toContain(q.cases[k]);
    }
  });
  it('on marche sur le trottoir et le passage piéton, pas sur la chaussée ni dans un bâtiment', () => {
    expect(estMur('V')).toBe(false);
    expect(estMur('X')).toBe(false);
    expect(estMur('U')).toBe(false);
    expect(estMur('G')).toBe(false);
    for (const c of 'ZBQJ') expect(estMur(c as Case)).toBe(true);
    // Un bout de rue : trottoir, chaussée, trottoir.
    const g = { largeur: 5, hauteur: 3, cases: 'BBBBB' + 'BVZVB' + 'BBBBB' };
    const d = { ...nouveauDonjon(g, 'rue', 'dessin'), x: 1, y: 1, cap: 1 as const };
    expect(bouger(d, 'avancer').deplace).toBe(false);
    const x = { ...nouveauDonjon({ ...g, cases: 'BBBBB' + 'BVXVB' + 'BBBBB' }, 'rue', 'dessin'), x: 1, y: 1, cap: 1 as const };
    expect(bouger(x, 'avancer').deplace).toBe(true);
    expect(nouveauDonjon(g, 'rue', 'dessin').ville).toBe(true);
  });
  it('la porte qu’on a devant soi', () => {
    const g = { largeur: 3, hauteur: 3, cases: 'BQB' + 'BVB' + 'BBB' };
    const d = { ...nouveauDonjon(g, 'rue', 'dessin'), x: 1, y: 1, cap: 0 as const };
    expect(porteDevant(d)).toBe(1);
    expect(porteDevant({ ...d, cap: 2 })).toBeUndefined();
    expect(caseEn(d, 1, 0)).toBe('Q');
  });
  it('les bâtiments reçoivent des noms, et tout ce qu’on peut y faire', () => {
    const b = nommerBatiments([3, 7, 9], ['Cinéma', 'Café'], graine(3));
    expect(Object.keys(b)).toEqual(['3', '7', '9']);
    expect(b[3]!.choix).toEqual(['songe', 'films', 'rencontre', 'lieu']);
    expect(new Set([b[3]!.nom, b[7]!.nom])).toEqual(new Set(['Cinéma', 'Café']));
  });
  it('le taxi et le bus : prix et durées par défaut, réglables', () => {
    expect(tarifDe({}, 'taxi')).toEqual({ prix: 50, minutes: 90 });
    expect(tarifDe({}, 'bus')).toEqual({ prix: 5, minutes: 270 });
    expect(tarifDe({ trajets: { bus: { prix: 2, minutes: 60 } } }, 'bus')).toEqual({ prix: 2, minutes: 60 });
  });
  it('payer en faisant la monnaie, ou ne pas pouvoir', () => {
    expect(payer({ po: 0, pa: 0, pc: 4 }, 5)).toBeUndefined();
    expect(payer({ po: 1, pa: 0, pc: 0 }, 5)).toEqual({ po: 0, pa: 9, pc: 5 });
    expect(payer({ po: 2, pa: 3, pc: 4 }, 50)).toEqual({ po: 1, pa: 8, pc: 4 });
  });
  it('les durées en heures et minutes', () => {
    expect(dureeLisible(90)).toMatch(/1\D+30/);
    expect(dureeLisible(270)).toMatch(/4\D+30/);
    expect(dureeLisible(45)).toMatch(/45/);
  });
  it('le CSV de la ville : codes 15 à 22, et retour', () => {
    const v = grilleVilleVide(7);
    const g = lireCsv(versCsv({ ...v, cases: v.cases.replace(/V/, 'X').replace(/V/, 'U').replace(/V/, 'G') }));
    expect(g.cases).toContain('X');
    expect(g.cases).toContain('U');
    expect(versCsv(v).split('\n')[0]).toBe('18,18,18,18,18,18,18');
    expect(lireCsv('15,15,15\n15,15,15\n15,15,15\n').cases[0]).toBe('B');
  });
  it('le train, la voiture et l’avion rejoignent les moyens de voyage', () => {
    expect(MOYENS).toEqual(expect.arrayContaining(['train', 'voiture', 'avion']));
  });
});
