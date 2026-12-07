import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { filsOuverts, quetesDeLaSaga } from '../src/domaine/jeu';
import type { Fil } from '../src/domaine/fils';
import type { Quete } from '../src/domaine/types';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
const LE = '2026-12-07T10:00:00.000Z';
const quete = (id: string, statut: Quete['statut'], lien?: string) =>
  ({ id, titre: id, objectif: '', statut, jourCourant: 1, creeLe: LE, ...(lien ? { lien: { queteId: lien, nature: 'suite' } } : {}) }) as unknown as Quete;
const fil = (id: string, queteId: string | undefined, statut: Fil['statut'] = 'ouvert') =>
  ({ id, titre: id, nature: 'mystere', statut, pnjIds: [], lieuIds: [], indiceIds: [], evolutions: [], creeLe: LE, ...(queteId ? { queteId } : {}) }) as Fil;

describe('les fils d’une saga', () => {
  it('la quête suivie voit ses fils et ceux des quêtes liées, pas ceux d’une quête sans lien', async () => {
    const db = new BaseQuete('fils-saga');
    await db.open();
    bases.push(db);
    // A ← B ← C (suites), et T, la quête de test, sans lien.
    await db.quetes.bulkAdd([quete('A', 'accomplie'), quete('B', 'pause', 'A'), quete('C', 'active', 'B'), quete('T', 'pause')]);
    await db.fils.bulkAdd([fil('fA', 'A'), fil('fB', 'B'), fil('fC', 'C'), fil('fT', 'T'), fil('fini', 'C', 'resolu'), fil('ancien', undefined)]);
    expect([...(await quetesDeLaSaga(db, 'C'))].sort()).toEqual(['A', 'B', 'C']);
    expect((await filsOuverts(db)).map((f) => f.id).sort()).toEqual(['ancien', 'fA', 'fB', 'fC']);
    // On reprend la quête de test : elle ne voit que les siens.
    await db.quetes.update('C', { statut: 'pause' });
    await db.quetes.update('T', { statut: 'active' });
    expect((await filsOuverts(db)).map((f) => f.id).sort()).toEqual(['ancien', 'fT']);
    // Sans quête suivie : tout.
    await db.quetes.update('T', { statut: 'pause' });
    expect(await filsOuverts(db)).toHaveLength(5);
  });
});
