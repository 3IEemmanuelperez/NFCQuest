import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, importerSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';
import { carreCentre, creaturesAvecPortrait, enregistrerPortrait, lirePortrait, retirerPortrait } from '../src/domaine/portraits';

describe('les portraits des créatures', () => {
  it('garde le plus grand carré centré, réduit', () => {
    expect(carreCentre(1600, 1000)).toEqual({ sx: 300, sy: 0, cote: 1000, sortie: 720 });
    expect(carreCentre(300, 500)).toEqual({ sx: 0, sy: 100, cote: 300, sortie: 300 });
  });

  it('un portrait par créature ; la sauvegarde l’emporte', async () => {
    const db = new BaseQuete('portraits-1');
    const octets = new Uint8Array([255, 216, 1, 2, 3]).buffer;
    await enregistrerPortrait(db, 'gobelin', { type: 'image/jpeg', donnees: octets });
    await enregistrerPortrait(db, 'gobelin', { type: 'image/jpeg', donnees: octets });
    expect(await db.portraits.count()).toBe(1);

    const s = lireSauvegarde(JSON.stringify(await exporterSauvegarde(db, 'test')), db.verno);
    const autre = new BaseQuete('portraits-2');
    await importerSauvegarde(autre, s);
    expect(new Uint8Array((await lirePortrait(autre, 'gobelin'))!.donnees)).toEqual(new Uint8Array(octets));

    await retirerPortrait(autre, 'gobelin');
    expect(await lirePortrait(autre, 'gobelin')).toBeUndefined();
  });
  it('les créatures qui ont leur photo, pour écrire leur nom en orange', async () => {
    const db = new BaseQuete('portraits-orange');
    const octets = new Uint8Array([255, 216, 9]).buffer;
    await enregistrerPortrait(db, 'gobelin', { type: 'image/jpeg', donnees: octets });
    await enregistrerPortrait(db, 'ogre', { type: 'image/jpeg', donnees: octets });
    await retirerPortrait(db, 'ogre');
    expect([...(await creaturesAvecPortrait(db))]).toEqual(['gobelin']);
  });
});
