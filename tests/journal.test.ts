import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { noterEvenement } from '../src/domaine/evenement';
import {
  ajouterTrouvaille,
  arriver,
  declarerQuete,
  evoluerFil,
  lireBourse,
  noterCombat,
  ouvrirFil,
  rencontrer,
  traiterTap,
} from '../src/domaine/jeu';
import { bilanEffacementEntree, deplacerEntree, effacerEntree, placeEntree } from '../src/domaine/journal';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
const T0 = new Date('2026-12-07T08:00:00Z');
const plus = (min: number) => new Date(T0.getTime() + min * 60_000);

async function monde() {
  const db = new BaseQuete(`journal-${n++}`);
  await db.open();
  bases.push(db);
  const r = await declarerQuete(db, 'Q', '', T0);
  return { db, aube: r.entreeId };
}

describe('effacer une entrée', () => {
  it('l’Aube ne s’efface pas', async () => {
    const { db, aube } = await monde();
    expect((await bilanEffacementEntree(db, aube)).interdit).toContain('Aube');
    await expect(effacerEntree(db, aube)).rejects.toThrow();
  });

  it('une Route vide\u00a0: seule la ligne part', async () => {
    const { db } = await monde();
    const t = await traiterTap(db, 'route', plus(5));
    expect(await bilanEffacementEntree(db, t.entreeId!)).toEqual({ lignes: [], avis: [] });
    await effacerEntree(db, t.entreeId!);
    expect(await db.entrees.get(t.entreeId!)).toBeUndefined();
  });

  it('un lieu créé par l’entrée part avec elle\u00a0; un lieu déjà connu perd seulement la visite', async () => {
    const { db } = await monde();
    const t1 = await traiterTap(db, 'lieu', plus(5));
    const tour = await arriver(db, t1.entreeId!, { nouveau: { nom: 'La tour', type: 'ruines', eau: false } }, false, plus(5));
    expect((await bilanEffacementEntree(db, t1.entreeId!)).lignes).toEqual(['le lieu «\u00a0La tour\u00a0»']);
    await effacerEntree(db, t1.entreeId!);
    expect(await db.lieux.get(tour.id)).toBeUndefined();

    // Un lieu visité un autre jour reste, sans la visite effacée.
    const t2 = await traiterTap(db, 'lieu', plus(10));
    const village = await arriver(db, t2.entreeId!, { nouveau: { nom: 'Le village', type: 'village', eau: true } }, false, plus(10));
    await db.lieux.update(village.id, { visites: [{ queteId: 'autre', jour: 1, le: T0.toISOString() }, ...(await db.lieux.get(village.id))!.visites] });
    const t3 = await traiterTap(db, 'lieu', plus(20));
    await arriver(db, t3.entreeId!, { lieuId: village.id }, false, plus(20)); // même jour : pas de nouvelle visite
    await effacerEntree(db, t2.entreeId!);
    expect((await db.lieux.get(village.id))!.visites).toHaveLength(1);
  });

  it('un PNJ, un objet, des pièces, un indice', async () => {
    const { db } = await monde();
    const r = await traiterTap(db, 'rencontre', plus(5));
    const berthe = await rencontrer(db, r.entreeId!, { nouveau: { nom: 'Berthe' } }, plus(5));
    const t = await traiterTap(db, 'trouvaille', plus(10));
    await ajouterTrouvaille(db, t.entreeId!, { type: 'objet', nom: 'Corde', quantite: 2, sorte: 'equipement' }, plus(10));
    await ajouterTrouvaille(db, t.entreeId!, { type: 'pieces', pieces: { po: 7, pa: 0, pc: 3 } }, plus(10));
    await ajouterTrouvaille(db, t.entreeId!, { type: 'indice', texte: 'Un sceau' }, plus(10));
    // Une corde déjà portée, trouvée encore : l'effacement retire seulement ce qui a été ajouté.
    const t2 = await traiterTap(db, 'trouvaille', plus(20));
    await ajouterTrouvaille(db, t2.entreeId!, { type: 'objet', nom: 'Corde', quantite: 1, sorte: 'equipement' }, plus(20));
    expect((await db.objets.toArray())[0]!.quantite).toBe(3);

    expect((await bilanEffacementEntree(db, t.entreeId!)).lignes).toEqual(['l’objet «\u00a0Corde\u00a0»', '7 po, 3 pc de la bourse', 'l’indice «\u00a0Un sceau\u00a0»']);
    await effacerEntree(db, t2.entreeId!);
    expect((await db.objets.toArray())[0]!.quantite).toBe(2);
    await effacerEntree(db, t.entreeId!);
    expect(await db.objets.count()).toBe(0);
    expect(await db.indices.count()).toBe(0);
    expect(await lireBourse(db)).toEqual({ po: 0, pa: 0, pc: 0 });
    await effacerEntree(db, r.entreeId!);
    expect(await db.pnjs.get(berthe.id)).toBeUndefined();
  });

  it('un combat part avec son XP\u00a0; un fil ouvert, une étape de fil, un événement', async () => {
    const { db } = await monde();
    const c = await traiterTap(db, 'combat', plus(5));
    await noterCombat(db, c.entreeId!, { adversaires: [{ nom: 'Loup', nombre: 1, fp: '1/4' }], issue: 'victoire', xp: 50 }, plus(5));
    expect((await bilanEffacementEntree(db, c.entreeId!)).lignes).toEqual(['le combat, et ses 50 XP']);
    await effacerEntree(db, c.entreeId!);
    expect(await db.combats.count()).toBe(0);

    const f = await traiterTap(db, 'fil', plus(10));
    const fil = await ouvrirFil(db, f.entreeId!, { titre: 'Le messager', nature: 'mystere', pnjIds: [], lieuIds: [], indiceIds: [], horloge: 4 }, plus(10));
    const f2 = await traiterTap(db, 'fil', plus(20));
    await evoluerFil(db, f2.entreeId!, fil.id, 'complication', 'Ça se gâte', plus(20));
    const e = await traiterTap(db, 'evenement', plus(30));
    await noterEvenement(db, e.entreeId!, { texte: 'Un corbeau', fort: true, filId: fil.id }, plus(30));
    expect((await db.fils.get(fil.id))!.evolutions).toHaveLength(3);
    expect((await db.fils.get(fil.id))!.horloge!.remplis).toBe(1);

    await effacerEntree(db, f2.entreeId!);
    const apres = (await db.fils.get(fil.id))!;
    expect(apres.evolutions.map((x) => x.sorte)).toEqual(['ouverture', 'note']);
    expect(apres.horloge!.remplis).toBe(0);
    await effacerEntree(db, e.entreeId!);
    expect((await db.fils.get(fil.id))!.evolutions).toHaveLength(1);
    await effacerEntree(db, f.entreeId!);
    expect(await db.fils.count()).toBe(0);
  });
});

describe('réordonner le journal', () => {
  it('monter et descendre dans la journée, jamais au-dessus de l’Aube', async () => {
    const { db, aube } = await monde();
    const a = (await traiterTap(db, 'evenement', plus(5))).entreeId!;
    const b = (await traiterTap(db, 'evenement', plus(10))).entreeId!;
    const c = (await traiterTap(db, 'evenement', plus(15))).entreeId!;
    const ordre = async () =>
      (await db.entrees.where('queteId').equals((await db.entrees.get(aube))!.queteId!).sortBy('creeLe')).map((x) => x.id);
    expect(await ordre()).toEqual([aube, a, b, c]);
    expect(await placeEntree(db, a)).toEqual({ rang: 2, total: 4, peutAvancer: false, peutReculer: true });
    expect(await placeEntree(db, aube)).toMatchObject({ peutAvancer: false, peutReculer: false });

    expect(await deplacerEntree(db, c, -1)).toBe(true);
    expect(await ordre()).toEqual([aube, a, c, b]);
    expect(await deplacerEntree(db, c, -1)).toBe(true);
    expect(await ordre()).toEqual([aube, c, a, b]);
    expect(await deplacerEntree(db, c, -1)).toBe(false); // l'Aube reste en tête
    expect(await deplacerEntree(db, b, 1)).toBe(false); // dernière
    expect(await deplacerEntree(db, aube, 1)).toBe(false);
    // Les heures suivent l'ordre.
    expect((await db.entrees.get(c))!.creeLe).toBe(plus(5).toISOString());
  });
});
