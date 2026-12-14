import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { delierLieu, donjonDuLieu, donjonsLiables, enregistrerDonjon, grilleVide, lierDonjon, nouveauDonjon } from '../src/domaine/donjon';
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

    expect((await donjonsLiables(db)).map((d) => d.nom)).toEqual(['La cave', 'La crypte']);
    await lierDonjon(db, cave.id, auberge.id);
    expect((await donjonDuLieu(db, auberge.id))?.id).toBe(cave.id);
    expect((await donjonsLiables(db)).map((d) => d.nom)).toEqual(['La crypte']);
    expect((await donjonsLiables(db, auberge.id)).map((d) => d.nom)).toEqual(['La cave', 'La crypte']);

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
