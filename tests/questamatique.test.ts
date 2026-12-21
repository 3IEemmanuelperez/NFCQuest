// 6.9 : le Questamatique, le combat qui se joue tout seul.
import { describe, expect, it } from 'vitest';
import { chargerBestiaire } from '../src/domaine/bestiaire';
import { hasardAGraine } from '../src/domaine/hasard';
import { calculer, nouveauHeros, type Heros } from '../src/domaine/heros';
import {
  attaquesDeCreature,
  attaquesDeHeros,
  caDeCreature,
  choisirCible,
  degatsMoyens,
  jouerTour,
  nouvelEtat,
  passerLaMain,
  pvDe,
  soinsDeHeros,
  vainqueur,
  type Acteur,
  type EtatAuto,
  type Evenement,
} from '../src/domaine/questamatique';

const T0 = new Date('2026-12-21T21:00:00Z');

function heros(id: string, nom: string, f: Partial<Heros> = {}): Heros {
  const h = nouveauHeros(id, T0);
  return {
    ...h,
    nom,
    niveau: 5,
    carac: { for: 16, dex: 12, con: 14, int: 10, sag: 12, cha: 10 },
    armes: [{ id: 'epee', nom: 'Épée longue', carac: 'for', maitrise: true, magique: 0, degats: [{ nombre: 1, faces: 8, bonus: 0, type: 'tranchant', plusMod: true }] }],
    ...f,
    pv: { actuels: 40, temporaires: 0, ...f.pv },
  };
}

function acteurHeros(h: Heros, init: number, auto = true): Acteur {
  const { attaques, parTour } = attaquesDeHeros(h);
  return { cle: `heros-${h.id}`, nom: h.nom, camp: 'nous', ca: calculer(h).ca, initiative: init, fiche: h, pv: 0, pvMax: 0, attaques, parTour, soins: soinsDeHeros(h), auto, compagnie: true };
}
const gobelin = (n: number, pv = 7, init = 10): Acteur => ({
  cle: `gob-${n}`, nom: `Gobelin ${n}`, camp: 'eux', ca: 15, initiative: init, pv, pvMax: 7,
  attaques: [{ nom: 'Cimeterre', toucher: 4, degats: [{ formule: '1d6 + 2', type: 'tranchant' }] }], parTour: 1, soins: [], auto: true, compagnie: false,
});

/** Jouer jusqu'à la fin (ou une borne), en gardant tout ce qui s'est dit. */
function jusquauBout(e0: EtatAuto, graine = 7, borne = 400): { e: EtatAuto; evts: Evenement[] } {
  const h = hasardAGraine(graine);
  let e = e0;
  const evts: Evenement[] = [];
  for (let k = 0; k < borne && !e.fin; k++) {
    const r = jouerTour(e, h);
    evts.push(...r.evts);
    e = r.evts.some((x) => x.type === 'main') ? passerLaMain(r.etat).etat : r.etat;
  }
  return { e, evts };
}

describe('les combattants', () => {
  it('une créature du SRD : ses attaques lues dans ses Actions, ses attaques multiples, sa CA', async () => {
    const b = await chargerBestiaire();
    const ogre = b.parId.get('ogre')!;
    const { attaques } = attaquesDeCreature(ogre);
    expect(attaques.length).toBeGreaterThan(0);
    expect(attaques[0]!.toucher).toBeGreaterThan(0);
    expect(caDeCreature(ogre)).toBeGreaterThan(8);
    const multi = b.creatures.find((c) => c.sections.some((s) => s.entrees.some((e) => /attaques? multiples?|multiattack|ataque m[uú]ltiple/i.test(e.nom))))!;
    expect(attaquesDeCreature(multi).parTour).toBeGreaterThanOrEqual(2);
  });

  it('un héros : ses armes, et l’Attaque supplémentaire du guerrier de niveau 5', () => {
    const h = heros('a', 'Aldric');
    const { attaques, parTour } = attaquesDeHeros(h);
    expect(attaques[0]!.nom).toBe('Épée longue');
    expect(attaques[0]!.toucher).toBe(3 + 3);
    expect(parTour).toBe(2);
    expect(attaquesDeHeros({ ...h, classe: 'magicien' }).parTour).toBe(1);
    expect(degatsMoyens(attaques[0]!)).toBeCloseTo(4.5 + 3);
  });

  it('un clerc qui a préparé Soins sait soigner', () => {
    const c = heros('c', 'Sœur Ilse', { classe: 'clerc', grimoire: { mineurs: [], prepares: ['soins'], livre: [] } });
    expect(soinsDeHeros(c)[0]?.formule).toBe('2d8 + 1');
    expect(soinsDeHeros(heros('x', 'X'))).toEqual([]);
  });
});

describe('le combat automatique', () => {
  it('va jusqu’à ce qu’un camp tombe, et raconte chaque coup avec son d20 contre la CA', () => {
    const e0 = nouvelEtat([acteurHeros(heros('a', 'Aldric'), 15), gobelin(1), gobelin(2)]);
    const { e, evts } = jusquauBout(e0);
    expect(e.fin).toBe('nous');
    expect(evts.at(-1)).toEqual({ type: 'fin', vainqueur: 'nous' });
    const attaques = evts.filter((x): x is Extract<Evenement, { type: 'attaque' }> => x.type === 'attaque');
    expect(attaques.length).toBeGreaterThan(2);
    for (const a of attaques) {
      expect(a.touche).toBe(a.d20.des[0]!.valeur !== 1 && (a.critique || a.d20.total >= a.ca));
      if (a.touche) expect(a.pvApres).toBe(Math.max(0, a.pvAvant - a.total));
    }
    expect(evts.some((x) => x.type === 'round')).toBe(true);
  });

  it('même graine, même combat', () => {
    const e0 = nouvelEtat([acteurHeros(heros('a', 'Aldric'), 15), gobelin(1), gobelin(2)]);
    // L'heure du lancer (« le ») mise à part : les mêmes dés, les mêmes coups.
    const sansHeure = (x: unknown) => JSON.stringify(x, (k, v) => (k === 'le' ? undefined : v));
    expect(sansHeure(jusquauBout(e0, 3).evts)).toBe(sansHeure(jusquauBout(e0, 3).evts));
  });

  it('la règle d’or : le bonus du camp s’ajoute au jet d’attaque', () => {
    const e0 = nouvelEtat([acteurHeros(heros('a', 'Aldric'), 15), gobelin(1)], { nous: 3, eux: -2 });
    const { evts } = jusquauBout(e0);
    for (const a of evts) if (a.type === 'attaque') expect(a.bonus).toBe(a.acteur === 'heros-a' ? 3 : -2);
  });

  it('on achève le plus blessé quand un coup suffit', () => {
    const e = nouvelEtat([acteurHeros(heros('a', 'Aldric'), 15), gobelin(1, 7), gobelin(2, 2)]);
    expect(choisirCible(e, e.acteurs[0]!, 7.5, () => 0.99)?.cle).toBe('gob-2');
  });

  it('un héros à terre lance ses jets contre la mort ; un soigneur le relève', () => {
    const blesse = heros('a', 'Aldric', { pv: { actuels: 0, temporaires: 0 }, agonie: { succes: 0, echecs: 0, etat: 'en-peril' } });
    const clerc = heros('c', 'Sœur Ilse', { classe: 'clerc', grimoire: { mineurs: [], prepares: ['soins'], livre: [] } });
    const e = nouvelEtat([acteurHeros(blesse, 20), acteurHeros(clerc, 18), gobelin(1, 7, 1)]);
    const r1 = jouerTour(e, hasardAGraine(1));
    expect(r1.evts[0]!.type).toBe('mort');
    const r2 = jouerTour(r1.etat, hasardAGraine(2));
    const soin = r2.evts.find((x) => x.type === 'soin');
    expect(soin).toBeDefined();
    expect(pvDe(r2.etat.acteurs.find((a) => a.cle === 'heros-a')!)).toBeGreaterThan(0);
    // Un emplacement de sort a été dépensé.
    expect(r2.etat.acteurs.find((a) => a.cle === 'heros-c')!.fiche!.emplacementsUtilises[0]).toBe(1);
  });

  it('un héros que tu joues toi-même arrête le combat à son tour', () => {
    const e = nouvelEtat([acteurHeros(heros('a', 'Aldric'), 20, false), gobelin(1)]);
    const r = jouerTour(e, hasardAGraine(1));
    expect(r.evts).toEqual([{ type: 'main', acteur: 'heros-a' }]);
    expect(r.etat.i).toBe(0);
    expect(passerLaMain(r.etat).etat.i).toBe(1);
  });

  it('la chute d’un héros de la Compagnie est annoncée', () => {
    const fragile = heros('a', 'Aldric', { pv: { actuels: 1, temporaires: 0 } });
    const ogres = [1, 2, 3].map((n) => ({ ...gobelin(n, 50, 30), attaques: [{ nom: 'Massue', toucher: 20, degats: [{ formule: '2d8 + 4', type: 'contondant' }] }] }));
    const { evts } = jusquauBout(nouvelEtat([acteurHeros(fragile, 1), ...ogres]));
    expect(evts.some((x) => x.type === 'tombe' && x.compagnie)).toBe(true);
    expect(vainqueur(jusquauBout(nouvelEtat([acteurHeros(fragile, 1), ...ogres])).e)).toBe('eux');
  });
});

describe('le Questamatique en combat libre (6.9.1)', async () => {
  const { texteFin } = await import('../src/ui/questamatique');
  it('pas de Compagnie : on annonce le camp gagnant et qui tient debout', () => {
    expect(texteFin('nous', true, ['Dragon rouge adulte'])).toContain('◆');
    expect(texteFin('nous', true, ['Dragon rouge adulte'])).toContain('Dragon rouge adulte');
    expect(texteFin('eux', true, ['Dragon bleu'])).toContain('◇');
    expect(texteFin('nous', false, [])).not.toContain('◆');
  });
});
