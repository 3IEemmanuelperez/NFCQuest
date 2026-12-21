// 6.2 : le dehors dans le Donjon — haies, arbres, rochers, eau, ciel ouvert, entrée de caverne.
import { describe, expect, it } from 'vitest';
import {
  bloqueVue,
  bouger,
  caseEn,
  estMur,
  evenementSur,
  grilleVide,
  indice,
  lireCsv,
  nouveauDonjon,
  passages,
  poserCase,
  versCsv,
  type Cap,
} from '../src/domaine/donjon';
import { lignesVue } from '../src/ui/donjon';

const CSV = `8,8,8,8,8,8,8
8,12,12,9,12,12,8
8,12,10,12,11,12,8
8,12,12,12,12,13,8
8,8,8,8,8,8,8
---
1,1,1,1,1,1,1
1,0,0,0,0,0,1
1,0,0,0,0,0,1
1,0,0,0,0,0,1
1,1,1,1,1,1,1
`;
const partie = (x: number, y: number, cap: Cap) => ({ ...nouveauDonjon(lireCsv(CSV), 'Clairière', 'csv'), x, y, cap });

describe('le dehors (6.2)', () => {
  it('lit et réécrit les nouveaux codes, en gardant les haies du bord', () => {
    const g = lireCsv(CSV);
    expect(caseEn(g, 0, 0)).toBe('H');
    expect(caseEn(g, 3, 1)).toBe('A');
    expect(caseEn(g, 2, 2)).toBe('R');
    expect(caseEn(g, 4, 2)).toBe('W');
    expect(caseEn(g, 1, 1)).toBe('O');
    expect(caseEn(g, 5, 3)).toBe('K');
    expect(versCsv(g)).toBe(CSV);
    // Un bord qui n'est pas un obstacle redevient un mur, comme avant.
    expect(caseEn(lireCsv('12,12,12\n12,12,12\n12,12,12'), 0, 0)).toBe('#');
  });

  it('on ne traverse ni haie, ni arbre, ni rocher, ni eau ; seules les parois arrêtent le regard', () => {
    for (const c of ['#', 'H', 'A', 'R', 'W'] as const) expect(estMur(c)).toBe(true);
    for (const c of ['.', 'O', 'K'] as const) expect(estMur(c)).toBe(false);
    expect(bloqueVue('H')).toBe(true);
    expect(bloqueVue('A')).toBe(false);
    expect(bouger(partie(2, 1, 1), 'avancer').deplace).toBe(false); // l'arbre
    expect(bouger(partie(2, 1, 2), 'avancer').deplace).toBe(false); // le rocher
    expect(bouger(partie(4, 1, 2), 'avancer').deplace).toBe(false); // l'eau
    expect(bouger(partie(1, 1, 2), 'avancer').deplace).toBe(true); // le ciel ouvert
    // On voit par-delà l'arbre, jusqu'à la haie du bord.
    const d = partie(1, 1, 1);
    expect(d.vues[indice(d, 4, 1)]).toBe('1');
  });

  it('l’entrée de caverne descend au niveau d’en dessous, comme un escalier', () => {
    const d = partie(5, 3, 0);
    expect(passages(d).descendre).toBe('niveau');
    expect(evenementSur(d, () => 0.99)?.type).toBe('escalier');
  });

  it('à ciel ouvert : des étoiles et pas de plafond ; dedans, rien ne change', () => {
    const dehors = lignesVue(partie(1, 3, 1));
    const dedans = lignesVue({ ...partie(1, 1, 1), z: 1, niveaux: 2 });
    const petites = (L: ReturnType<typeof lignesVue>) => L.filter(([a, b, c, e]) => Math.hypot(c! - a!, e! - b!) < 6).length;
    expect(petites(dehors)).toBeGreaterThanOrEqual(14);
    expect(petites(dedans)).toBe(0);
  });

  it('l’éditeur pose un obstacle sur le bord, jamais un sol', () => {
    const g = grilleVide(5, 5);
    expect(poserCase(g, 0, 2, 'H')[2 * 5]).toBe('H');
    expect(poserCase(g, 0, 2, 'O')).toBe(g.cases);
    expect(poserCase(g, 2, 2, 'K')[2 * 5 + 2]).toBe('K');
  });
});
