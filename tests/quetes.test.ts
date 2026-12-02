import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { enregistrerHeros, herosPresents, niveauxCompagnie } from '../src/domaine/compagnie';
import { nouveauHeros } from '../src/domaine/heros';
import {
  assignerHeros,
  cloreQuete,
  declarerQuete,
  lireEtat,
  queteAReprendre,
  quetesOuvertes,
  reprendreQuete,
  traiterTap,
} from '../src/domaine/jeu';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
async function nouvelleBase() {
  const db = new BaseQuete(`quetes-${n++}`);
  await db.open();
  bases.push(db);
  return db;
}
const t = (h: number) => new Date(Date.UTC(2026, 11, 2, h));

describe('plusieurs quêtes ouvertes', () => {
  it('une nouvelle quête met la quête suivie en pause ; on la reprend ; jamais au milieu d’une journée', async () => {
    const db = await nouvelleBase();
    await declarerQuete(db, 'Le col des Brumes', '', t(8));
    await expect(declarerQuete(db, 'Autre', '', t(9))).rejects.toThrow(/journée/);
    await traiterTap(db, 'crepuscule', t(10));
    const r = await declarerQuete(db, 'Le marchand disparu', '', t(11));
    expect(r.entreeId).toBeTruthy();
    const ouvertes = await quetesOuvertes(db);
    expect(ouvertes.map((q) => [q.titre, q.statut])).toEqual([
      ['Le marchand disparu', 'active'],
      ['Le col des Brumes', 'pause'],
    ]);
    await expect(reprendreQuete(db, ouvertes[1]!.id)).rejects.toThrow(/journée/);
    await traiterTap(db, 'crepuscule', t(12));
    await reprendreQuete(db, ouvertes[1]!.id);
    expect((await lireEtat(db)).quete!.titre).toBe('Le col des Brumes');
    expect((await lireEtat(db)).quete!.jourCourant).toBe(1);
  });

  it('après une clôture, on reprend d’abord la quête d’où elle venait', async () => {
    const db = await nouvelleBase();
    await declarerQuete(db, 'A', '', t(8));
    await traiterTap(db, 'crepuscule', t(9));
    const a = (await lireEtat(db)).quete!;
    await declarerQuete(db, 'B', '', t(10));
    await traiterTap(db, 'crepuscule', t(11));
    await declarerQuete(db, 'C', '', t(12), { lien: { queteId: a.id, nature: 'rencontre' } });
    const c = (await lireEtat(db)).quete!;
    expect(c.lien).toEqual({ queteId: a.id, nature: 'rencontre' });
    await cloreQuete(db, 'accomplie', t(13));
    expect((await queteAReprendre(db, (await db.quetes.get(c.id))!))!.titre).toBe('A');
    expect((await lireEtat(db)).etat).toBe('E0');
  });

  it('un héros ne vit qu’une quête : partir ailleurs le retire des autres ; seuls les présents comptent', async () => {
    const db = await nouvelleBase();
    const aldric = await enregistrerHeros(db, { ...nouveauHeros('a', t(1)), nom: 'Aldric', niveau: 5 });
    const mira = await enregistrerHeros(db, { ...nouveauHeros('m', t(2)), nom: 'Mira', niveau: 3 });
    await declarerQuete(db, 'A', '', t(8));
    expect((await herosPresents(db)).map((h) => h.nom)).toEqual(['Aldric', 'Mira']);
    await traiterTap(db, 'crepuscule', t(9));
    // Le groupe se sépare : Mira part seule.
    const a = (await lireEtat(db)).quete!;
    await declarerQuete(db, 'B', '', t(10), { lien: { queteId: a.id, nature: 'separation' }, herosIds: [mira.id] });
    expect((await herosPresents(db)).map((h) => h.nom)).toEqual(['Mira']);
    expect((await db.quetes.get(a.id))!.herosIds).toEqual([aldric.id]);
    expect(await niveauxCompagnie(db)).toEqual([3]);
    // À l'Aube, Aldric la rejoint : il quitte A.
    await assignerHeros(db, (await lireEtat(db)).quete!.id, [mira.id, aldric.id]);
    expect((await db.quetes.get(a.id))!.herosIds).toEqual([]);
  });
});

describe('par les badges', () => {
  it('Crépuscule met en pause ; l’Aube demande alors quelle quête vivre, sans rien noter', async () => {
    const { mettreEnPause } = await import('../src/domaine/jeu');
    const db = await nouvelleBase();
    await declarerQuete(db, 'A', '', t(8));
    await traiterTap(db, 'crepuscule', t(9));
    await mettreEnPause(db);
    expect((await lireEtat(db)).etat).toBe('E0');
    const avant = await db.entrees.count();
    const r = await traiterTap(db, 'aube', t(10));
    expect(r.action.type).toBe('choisir-matin');
    expect(await db.entrees.count()).toBe(avant);
    // Une autre quête, puis l'Aube suivante : encore le choix, puisque A attend.
    await declarerQuete(db, 'B', '', t(10));
    await traiterTap(db, 'crepuscule', t(11));
    expect((await traiterTap(db, 'aube', t(12))).action.type).toBe('choisir-matin');
  });

  it('sans quête en pause, l’Aube ouvre la journée directement', async () => {
    const db = await nouvelleBase();
    await declarerQuete(db, 'A', '', t(8));
    await traiterTap(db, 'crepuscule', t(9));
    expect((await traiterTap(db, 'aube', t(10))).action.type).toBe('ouvrir-journee');
  });
});
