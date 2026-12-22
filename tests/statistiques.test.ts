import { describe, expect, it } from 'vitest';
import { auteurDuJet, bilanCombat, repartitionD20, type Chronique } from '../src/domaine/chronique';
import type { Combat } from '../src/domaine/combat';
import { statistiques } from '../src/domaine/statistiques';

const lice = [
  { nom: 'Safa', camp: 'nous' as const, heros: true },
  { nom: 'Ogre 1', camp: 'eux' as const, heros: false },
  { nom: 'Ogre 2', camp: 'eux' as const, heros: false },
];

const chronique: Chronique = {
  debut: 0,
  round: 2,
  lice,
  faits: [
    { s: 'round', le: 1, round: 1 },
    { s: 'd20', le: 2, round: 1, auteur: 'Safa', nat: 20, total: 25, touche: true },
    { s: 'coup', le: 3, round: 1, auteur: 'Safa', cible: 'Ogre 1', campCible: 'eux', herosCible: false, degats: 18, bonus: 4, critique: true, pvApres: 41 },
    { s: 'd20', le: 4, round: 1, auteur: 'Ogre 1', nat: 1, total: 7, touche: false },
    { s: 'round', le: 5, round: 2 },
    { s: 'coup', le: 6, round: 2, auteur: 'Ogre 2', cible: 'Safa', campCible: 'nous', herosCible: true, degats: 13, bonus: 4, pvApres: 9 },
    { s: 'soin', le: 7, round: 2, cible: 'Safa', campCible: 'nous', herosCible: true, montant: 5, manuel: true },
    { s: 'coup', le: 8, round: 2, cible: 'Ogre 1', campCible: 'eux', herosCible: false, degats: 41, pvApres: 0, manuel: true },
  ],
};

describe('6.28 · la chronique et le bilan d’un combat', () => {
  it('reconnaît l’auteur d’un jet à son libellé, même « Ogre » pour « Ogre 2 »', () => {
    expect(auteurDuJet('Safa · Épée longue', lice)?.nom).toBe('Safa');
    expect(auteurDuJet('Ogre : Massue', lice)?.nom).toBe('Ogre 1');
    expect(auteurDuJet('Ogre 2 · Massue', lice)?.nom).toBe('Ogre 2');
    expect(auteurDuJet('Safari dans la plaine', lice)).toBeUndefined();
  });

  it('compte coups, critiques, bonus, soins, chutes et le plus gros coup', () => {
    const b = bilanCombat(chronique, 600000, 2);
    expect(b.rounds).toBe(2);
    expect(b.degatsNous).toBe(18 + 41);
    expect(b.degatsEux).toBe(13);
    expect(b.critiques).toBe(1);
    expect(b.echecs).toBe(1);
    expect(b.touches).toBe(1);
    expect(b.rates).toBe(1);
    // Le bonus ne compte que les coups jetés (pas l'ajustement à la main).
    expect(b.bonusDegats).toBe(8);
    expect(b.soins).toBe(5);
    expect(b.plusGrosCoup).toEqual({ degats: 41, cible: 'Ogre 1' });
    const safa = b.combattants.find((c) => c.nom === 'Safa')!;
    expect(safa.infliges).toBe(18);
    expect(safa.subis).toBe(13);
    expect(safa.critiques).toBe(1);
    expect(b.combattants.find((c) => c.nom === 'Ogre 1')!.tombe).toBe(true);
    expect(b.parRound).toEqual([
      { round: 1, nous: 18, eux: 0 },
      { round: 2, nous: 41, eux: 13 },
    ]);
    // La courbe des PV de la Compagnie : 0 au début, 0 après R1, 13 − 5 après R2.
    expect(b.pvCompagnie).toEqual([0, 0, 8]);
  });

  it('répartit les d20 sur leurs vingt faces', () => {
    const r = repartitionD20([1, 20, 20, 7]);
    expect(r).toHaveLength(20);
    expect(r[0]).toBe(1);
    expect(r[19]).toBe(2);
    expect(r[6]).toBe(1);
  });

  it('de combat en combat : victoires, XP, rounds, héros les plus redoutables', () => {
    const bilan = bilanCombat(chronique, 600000, 2);
    const c = (id: string, le: string, extra: Partial<Combat>): Combat => ({ id, entreeId: id, queteId: 'q', jour: 1, adversaires: [{ nom: 'Ogre', fp: '2', nombre: 2 }], issue: 'victoire', xp: 900, le, ...extra });
    const s = statistiques([c('b', '2026-12-02', { bilan, rounds: 2, pvPerdus: 8 }), c('a', '2026-12-01', { issue: 'defaite', xp: 0, rounds: 5 })]);
    expect(s.combats.map((x) => x.id)).toEqual(['a', 'b']);
    expect(s.dernier?.id).toBe('b');
    expect(s.victoires).toBe(1);
    expect(s.xp).toBe(900);
    expect(s.rounds).toEqual([5, 2]);
    expect(s.chroniques).toHaveLength(1);
    expect(s.heros[0]?.nom).toBe('Safa');
    expect(s.adversaires[0]).toEqual({ nom: 'Ogre', nombre: 4 });
    expect(s.dureeMoyenne).toBeCloseTo(10);
  });
});
