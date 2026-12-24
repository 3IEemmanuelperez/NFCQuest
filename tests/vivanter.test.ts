// 6.63 : vivanter un combat de quête après coup (sa chronique devient un combat vivant) ; le scroll de la
// page de garde devient une option, décochée par défaut.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import type { Chronique } from '../src/domaine/chronique';
import { illustrerTemps, nombreActions, vivanterCombat } from '../src/domaine/combatVivant';
import { combatDepuisBestiaire, declarerQuete, noterCombat } from '../src/domaine/jeu';
import { nouveauPlan } from '../src/domaine/montage';
import { lireReglages } from '../src/domaine/reglages';

const chronique: Chronique = {
  debut: 0,
  round: 2,
  lice: [
    { nom: 'Safa', camp: 'nous', heros: true },
    { nom: 'Ogre', camp: 'eux', heros: false },
  ],
  faits: [
    { s: 'round', le: 1, round: 1 },
    { s: 'd20', le: 2, round: 1, auteur: 'Ogre', nat: 1, total: 6, touche: false },
    { s: 'd20', le: 3, round: 1, auteur: 'Safa', nat: 18, total: 23, touche: true },
    { s: 'coup', le: 4, round: 1, auteur: 'Safa', cible: 'Ogre', campCible: 'eux', herosCible: false, degats: 12, critique: true, pvApres: 47 },
    { s: 'round', le: 5, round: 2 },
    { s: 'soin', le: 6, round: 2, auteur: 'Safa', cible: 'Safa', campCible: 'nous', herosCible: true, montant: 5 },
    { s: 'coup', le: 7, round: 2, auteur: 'Safa', cible: 'Ogre', campCible: 'eux', herosCible: false, degats: 47, pvApres: 0 },
  ],
};
const combat = { adversaires: [{ nom: 'Ogre', fp: '2' as const, nombre: 1 }], issue: 'victoire' as const, le: '2026-12-24T11:00:00Z', chronique };

describe('6.63 · vivanter un combat de quête', () => {
  it('la chronique devient des temps : le début, les rounds, chaque coup, chaque soin, chaque raté, la chute, l’issue', () => {
    let n = 0;
    const cv = vivanterCombat(combat, 'Ogre · 24/12', () => `t${++n}`);
    expect(cv.nom).toBe('Ogre · 24/12');
    expect(cv.temps.map((x) => x.sorte)).toEqual(['round', 'round', 'action', 'action', 'round', 'action', 'action', 'fin']);
    expect(nombreActions(cv)).toBe(4);
    expect(cv.temps[2]!.lignes[0]).toContain('Ogre');
    expect(cv.temps[3]!.lignes[0]).toContain('12');
    expect(cv.temps.at(-2)!.lignes).toHaveLength(2); // l'Ogre tombe
    expect(cv.temps.every((x) => x.plans.length === 0)).toBe(true);
  });

  it('sans chronique : le début et l’issue seulement', () => {
    const cv = vivanterCombat({ ...combat, chronique: undefined }, 'x');
    expect(cv.temps.map((x) => x.sorte)).toEqual(['round', 'fin']);
  });

  it('on illustre n’importe quel temps, après coup', () => {
    const cv = vivanterCombat(combat, 'x');
    const t3 = cv.temps[3]!.id;
    const p = { ...nouveauPlan({ famille: 'creature', cibleId: 'ogre', nom: 'Ogre' }, true), fois: 4 };
    const x = illustrerTemps(cv, t3, [p]);
    expect(x.temps[3]!.plans).toHaveLength(1);
    expect(x.temps[3]!.plans[0]!.fois).toBe(1);
    expect(x.temps.at(-1)!.plans).toHaveLength(0);
  });

  it('la chronique est gardée avec le combat noté, et le reste à la correction', async () => {
    const db = new BaseQuete('vivanter');
    await declarerQuete(db, 'Le pont de l’Ogre', '');
    const entreeId = (await combatDepuisBestiaire(db, combat.adversaires, new Date(), { chronique }))!;
    expect((await db.combats.where('entreeId').equals(entreeId).first())?.chronique?.faits).toHaveLength(7);
    await noterCombat(db, entreeId, { adversaires: combat.adversaires, issue: 'victoire', xp: 450 });
    expect((await db.combats.where('entreeId').equals(entreeId).first())?.chronique?.faits).toHaveLength(7);
  });
});

describe('6.63 · le scroll de la page de garde', () => {
  it('est une option, décochée par défaut', () => {
    expect(lireReglages().scrollGarde).toBe(false);
  });
});
