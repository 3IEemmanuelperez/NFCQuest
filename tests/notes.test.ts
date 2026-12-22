import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { ecrireNote, fichesAnnotees, idNote, lireNote, LONGUEUR_NOTE } from '../src/domaine/notes';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';

let db: BaseQuete;
beforeEach(async () => {
  db = new BaseQuete(`notes-${Math.random()}`);
  await db.open();
});

describe('notes personnelles (6.11)', () => {
  it('une note par fiche, réécrite à chaque fois', async () => {
    await ecrireNote(db, 'creature', 'ogre', 'Croisé au col.');
    await ecrireNote(db, 'creature', 'ogre', 'Croisé au col. Craint le feu ?');
    expect((await lireNote(db, 'creature', 'ogre'))?.texte).toBe('Croisé au col. Craint le feu ?');
    expect(await db.notes.count()).toBe(1);
    expect(idNote('sort', 'soins')).toBe('sort:soins');
  });

  it('les familles ne se mélangent pas', async () => {
    await ecrireNote(db, 'creature', 'x', 'bête');
    await ecrireNote(db, 'sort', 'x', 'magie');
    await ecrireNote(db, 'objet', 'y', 'trésor');
    expect((await lireNote(db, 'sort', 'x'))?.texte).toBe('magie');
    expect([...(await fichesAnnotees(db, 'creature'))]).toEqual(['x']);
  });

  it('vider la note l’efface ; la longueur est bornée', async () => {
    await ecrireNote(db, 'objet', 'anneau', 'À rendre.');
    expect(await ecrireNote(db, 'objet', 'anneau', '   \n')).toBeUndefined();
    expect(await lireNote(db, 'objet', 'anneau')).toBeUndefined();
    const n = await ecrireNote(db, 'objet', 'anneau', 'a'.repeat(LONGUEUR_NOTE + 50));
    expect(n?.texte.length).toBe(LONGUEUR_NOTE);
  });

  it('voyagent dans la sauvegarde', async () => {
    await ecrireNote(db, 'creature', 'ogre', 'Mon premier ogre.');
    const s = await exporterSauvegarde(db, 'x');
    expect(s.notes?.length).toBe(1);
    const db2 = new BaseQuete(`notes-${Math.random()}`);
    await db2.open();
    await importerSauvegarde(db2, s);
    expect((await lireNote(db2, 'creature', 'ogre'))?.texte).toBe('Mon premier ogre.');
  });
});
