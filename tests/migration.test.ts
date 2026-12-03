// La migration de la base V0 (schéma 1) vers la V1 (schéma 2) ne perd rien.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { lireEtat, traiterTap, toutesLesEntrees } from '../src/domaine/jeu';

it('une partie de la V0 est reprise en V1, avec saison et climat par défaut', async () => {
  const nom = 'migration-v0';
  const v0 = new Dexie(nom);
  v0.version(1).stores({
    quetes: 'id, statut',
    journees: 'id, queteId, [queteId+numero]',
    entrees: 'id, queteId, journeeId, creeLe',
    meta: 'cle',
  });
  await v0.table('quetes').add({
    id: 'q1', titre: 'Le phare noir', objectif: 'Rallumer le phare', statut: 'active',
    debut: '2026-11-30T19:00:00.000Z', jourCourant: 1,
  });
  await v0.table('journees').add({
    id: 'j1', queteId: 'q1', numero: 1, ouverte: false, moment: 'soir', mode: 'indetermine',
    ouverteLe: '2026-11-30T19:00:00.000Z',
  });
  await v0.table('entrees').add({
    id: 'e1', queteId: 'q1', journeeId: 'j1', creeLe: '2026-11-30T19:00:00.000Z', badge: 'aube',
    contexte: { jour: 1, moment: 'matin', mode: 'indetermine' }, resume: 'Aube : jour 1', source: 'moi-meme',
  });
  v0.close();

  const db = new BaseQuete(nom);
  await db.open();
  expect(db.verno).toBe(10);
  const [q] = await db.quetes.toArray();
  expect(q?.titre).toBe('Le phare noir');
  expect(q?.saison).toBe('automne'); // 30 novembre
  expect(q?.climat).toBe('tempere');
  expect(await toutesLesEntrees(db)).toHaveLength(1);

  await traiterTap(db, 'aube', new Date('2026-12-01T08:00:00Z'));
  const etat = await lireEtat(db);
  expect(etat.journee?.numero).toBe(2);
  expect(etat.journee?.meteo).toBeDefined();
  await db.delete();
});
