import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  delierLieu,
  donjonDuLieu,
  donjonsLiables,
  enregistrerDonjon,
  entrerPar,
  grilleVide,
  indice,
  issueIci,
  lieuxDuDonjon,
  lierDonjon,
  nomChoixEntree,
  nouveauDonjon,
  portesDe,
  poserCase,
  ressortir,
} from '../src/domaine/donjon';
import { arriver, declarerQuete, lireEtat, traiterTap } from '../src/domaine/jeu';
import { annulerBadge, effacerEntree } from '../src/domaine/journal';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
const T0 = new Date('2026-12-14T08:00:00Z');
const plus = (min: number) => new Date(T0.getTime() + min * 60_000);

async function monde() {
  const db = new BaseQuete(`annuler-${n++}`);
  await db.open();
  bases.push(db);
  await declarerQuete(db, 'Q', '', T0);
  return db;
}

describe('Annuler ce badge (5.6)', () => {
  it('le lieu créé disparaît et la journée retrouve son mode et son lieu d’avant', async () => {
    const db = await monde();
    const t1 = await traiterTap(db, 'lieu', plus(5));
    const village = await arriver(db, t1.entreeId!, { nouveau: { nom: 'Le village', type: 'village', eau: false } }, false, plus(5));
    const avant = (await lireEtat(db)).journee!;
    expect(avant.lieuId).toBe(village.id);

    const route = await traiterTap(db, 'route', plus(30));
    const t2 = await traiterTap(db, 'lieu', plus(60));
    const tour = await arriver(db, t2.entreeId!, { nouveau: { nom: 'La tour', type: 'ruines', eau: false } }, false, plus(60));
    const modeAvantLieu = (await db.entrees.get(t2.entreeId!))!.avant!.mode;

    await annulerBadge(db, t2.entreeId!);
    expect(await db.entrees.get(t2.entreeId!)).toBeUndefined();
    expect(await db.lieux.get(tour.id)).toBeUndefined();
    const apres = (await lireEtat(db)).journee!;
    expect(apres.mode).toBe(modeAvantLieu);
    expect(apres.lieuId).toBe(village.id);
    expect(await db.entrees.get(route.entreeId!)).toBeDefined();
  });

  it('retoucher le badge juste après une annulation ouvre une entrée neuve, pas l’ancienne', async () => {
    const db = await monde();
    const t1 = await traiterTap(db, 'rencontre', plus(5));
    await annulerBadge(db, t1.entreeId!);
    const t2 = await traiterTap(db, 'rencontre', plus(5.1));
    expect(t2.doublon).toBe(false);
    expect(t2.entreeId).not.toBe(t1.entreeId);
    expect(await db.entrees.get(t2.entreeId!)).toBeDefined();
  });
});

describe('un lieu et son donjon (5.6)', () => {
  const donjon = async (db: BaseQuete, nom: string) => enregistrerDonjon(db, nouveauDonjon(grilleVide(7, 7), nom, 'dessin'));

  it('un seul donjon par lieu ; délier rend le donjon libre', async () => {
    const db = await monde();
    const t = await traiterTap(db, 'lieu', plus(5));
    const auberge = await arriver(db, t.entreeId!, { nouveau: { nom: 'Le Poney', type: 'auberge', eau: false } }, false, plus(5));
    const cave = await donjon(db, 'La cave');
    const crypte = await donjon(db, 'La crypte');

    expect((await donjonsLiables(db)).map((c) => c.d.nom)).toEqual(['La cave', 'La crypte']);
    await lierDonjon(db, cave.id, auberge.id);
    expect((await donjonDuLieu(db, auberge.id))?.id).toBe(cave.id);
    expect((await donjonsLiables(db)).map((c) => c.d.nom)).toEqual(['La crypte']);
    expect((await donjonsLiables(db, auberge.id)).map((c) => c.d.nom)).toEqual(['La cave', 'La crypte']);

    await lierDonjon(db, crypte.id, auberge.id);
    expect((await donjonDuLieu(db, auberge.id))?.id).toBe(crypte.id);
    expect((await db.donjons.get(cave.id))?.lieuId).toBeUndefined();

    await delierLieu(db, auberge.id);
    expect(await donjonDuLieu(db, auberge.id)).toBeUndefined();
    expect(await db.donjons.count()).toBe(2);
  });

  it('effacer l’entrée qui a créé le lieu libère son donjon', async () => {
    const db = await monde();
    const t = await traiterTap(db, 'lieu', plus(5));
    const tour = await arriver(db, t.entreeId!, { nouveau: { nom: 'La tour', type: 'ruines', eau: false } }, false, plus(5));
    const d = await donjon(db, 'Les oubliettes');
    await lierDonjon(db, d.id, tour.id);
    await effacerEntree(db, t.entreeId!);
    expect((await db.donjons.get(d.id))?.lieuId).toBeUndefined();
  });
});

describe('un donjon à plusieurs entrées (5.7)', () => {
  // La Moria : la porte de Durin à l'ouest, la sortie après le pont à l'est.
  const moria = () => {
    let g = grilleVide(9, 3);
    g = { ...g, cases: poserCase(g, 1, 1, 'D') };
    g = { ...g, cases: poserCase(g, 7, 1, 'D') };
    g = { ...g, cases: poserCase(g, 4, 1, 'C') };
    return nouveauDonjon(g, 'La Moria', 'dessin');
  };

  it('deux entrées, deux lieux : chacun ouvre sur sa porte, et la partie est la même', async () => {
    const db = await monde();
    const t1 = await traiterTap(db, 'lieu', plus(5));
    const durin = await arriver(db, t1.entreeId!, { nouveau: { nom: 'La porte de Durin', type: 'ruines', eau: true } }, false, plus(5));
    const m = await enregistrerDonjon(db, moria());
    expect(portesDe(m).map((p) => p.n)).toEqual([1, 2]);
    expect((await donjonsLiables(db)).map(nomChoixEntree)).toEqual(['La Moria · entrée 1', 'La Moria · entrée 2']);

    await lierDonjon(db, m.id, durin.id); // la première entrée libre
    const route = await traiterTap(db, 'route', plus(30));
    expect(route.entreeId).toBeDefined();
    const t2 = await traiterTap(db, 'lieu', plus(60));
    const rigoles = await arriver(db, t2.entreeId!, { nouveau: { nom: 'Les Rigoles Sombres', type: 'site', eau: true } }, false, plus(60));
    await lierDonjon(db, m.id, rigoles.id); // la seconde
    const lie = (await db.donjons.get(m.id))!;
    expect(lieuxDuDonjon(lie)).toEqual([durin.id, rigoles.id]);
    expect((await donjonDuLieu(db, rigoles.id))?.id).toBe(m.id);

    // On entre par la porte de Durin, on ouvre le coffre, on marche jusqu'à l'autre entrée.
    let d = entrerPar(lie, durin.id);
    expect([d.x, d.y]).toEqual([1, 1]);
    d = { ...d, faits: [indice(d, 4, 1)], x: 7, y: 1 };
    expect(issueIci(d)?.lieuId).toBe(rigoles.id);
    d = await ressortir(db, d, rigoles.id, plus(90));
    expect(d.porteActuelle).toBe(rigoles.id);
    expect((await lireEtat(db)).journee!.lieuId).toBe(rigoles.id);
    const derniere = (await db.entrees.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe)).at(-1)!;
    expect(derniere.resume).toBe('Donjon «\u00a0La Moria\u00a0»\u00a0: on ressort à Les Rigoles Sombres.');

    // Par la même porte, on reprend où l'on était ; par l'autre, on se retrouve à son entrée, coffre toujours ouvert.
    expect([entrerPar(d, rigoles.id).x, entrerPar(d, rigoles.id).y]).toEqual([7, 1]);
    const parDurin = entrerPar({ ...d, x: 5, y: 1 }, durin.id);
    expect([parDurin.x, parDurin.y, parDurin.porteActuelle]).toEqual([1, 1, durin.id]);
    expect(parDurin.faits).toEqual([indice(d, 4, 1)]);
  });

  it('un lieu ne mène qu’à une entrée ; un ancien donjon (lieuId) se lit comme sa première entrée', async () => {
    const db = await monde();
    const t = await traiterTap(db, 'lieu', plus(5));
    const tour = await arriver(db, t.entreeId!, { nouveau: { nom: 'La tour', type: 'ruines', eau: false } }, false, plus(5));
    const ancien = await enregistrerDonjon(db, { ...moria(), nom: 'Ancien', lieuId: tour.id });
    expect(portesDe(ancien)[0]!.lieuId).toBe(tour.id);
    expect((await donjonDuLieu(db, tour.id))?.id).toBe(ancien.id);
    // Un ancien donjon à une seule entrée reprend où l'on était.
    const seul = { ...nouveauDonjon(grilleVide(5, 3), 'Seul', 'dessin'), lieuId: tour.id, x: 3, y: 1 };
    expect([entrerPar(seul, tour.id).x]).toEqual([3]);

    const m = await enregistrerDonjon(db, moria());
    await lierDonjon(db, m.id, tour.id, portesDe(m)[1]!.i);
    expect(lieuxDuDonjon((await db.donjons.get(ancien.id))!)).toEqual([]);
    expect(portesDe((await db.donjons.get(m.id))!)[1]!.lieuId).toBe(tour.id);
  });
});
