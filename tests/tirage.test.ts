import { describe, expect, it } from 'vitest';
import { chargerBestiaireComplet, SRD } from '../src/domaine/univers';
import { candidats, tirerCreature } from '../src/domaine/tirage';
import 'fake-indexeddb/auto';
import { BaseQuete } from '../src/donnees/base';

describe('le tirage au hasard du Bestiaire', () => {
  it('respecte le FP et les univers choisis', async () => {
    const db = new BaseQuete('tirage');
    await db.open();
    const b = await chargerBestiaireComplet(db);
    const fp3 = candidats(b.creatures, '3', [SRD.id]);
    expect(fp3.length).toBeGreaterThan(5);
    expect(fp3.every((c) => c.fp === '3')).toBe(true);
    expect(candidats(b.creatures, '3', [])).toEqual([]); // aucun univers : rien
    for (let i = 0; i < 20; i++) {
      const c = tirerCreature(b.creatures, '3', [SRD.id])!;
      expect(c.fp).toBe('3');
    }
    expect(candidats(b.creatures, '', [SRD.id]).length).toBe(b.creatures.length);
    await db.delete();
  });
  it('ne retire pas la même deux fois de suite', async () => {
    const db = new BaseQuete('tirage2');
    await db.open();
    const b = await chargerBestiaireComplet(db);
    const premier = tirerCreature(b.creatures, '3', [SRD.id], undefined, () => 0)!;
    const second = tirerCreature(b.creatures, '3', [SRD.id], premier.id, () => 0)!;
    expect(second.id).not.toBe(premier.id);
    expect(tirerCreature(b.creatures, '30', [SRD.id], 'x')?.fp).toBe('30');
    await db.delete();
  });
});
