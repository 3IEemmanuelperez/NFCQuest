import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { ajouterPhotoNote, ajouterVideoNote, commeVideo, mediaNoteDepuisSauvegarde, mediaNoteVersSauvegarde, mediasDeLaNote, retirerMediaNote } from '../src/domaine/mediasNotes';

const buf = (...o: number[]) => new Uint8Array(o).buffer;

describe('6.38 · l’album des notes', () => {
  it('range photos et vidéos par fiche, dans l’ordre où on les ajoute', async () => {
    const db = new BaseQuete(`album-${Math.random()}`);
    await ajouterPhotoNote(db, 'creature', 'ogre', { type: 'image/jpeg', donnees: buf(1) }, new Date('2026-12-23T01:00:00Z'));
    await ajouterVideoNote(db, 'creature', 'ogre', { images: [buf(2), buf(3)], fps: 20, cote: 360 }, new Date('2026-12-23T01:01:00Z'));
    await ajouterPhotoNote(db, 'sort', 'boule-de-feu', { type: 'image/jpeg', donnees: buf(9) });
    const l = await mediasDeLaNote(db, 'creature', 'ogre');
    expect(l.map((m) => m.sorte)).toEqual(['photo', 'video']);
    expect(commeVideo(l[1]!).images).toHaveLength(2);
    expect(commeVideo(l[1]!).boucle).toBe('fondue');
    await retirerMediaNote(db, l[0]!.id);
    expect(await mediasDeLaNote(db, 'creature', 'ogre')).toHaveLength(1);
    db.close();
  });
  it('passe par la sauvegarde', async () => {
    const db = new BaseQuete(`album-${Math.random()}`);
    const p = await ajouterPhotoNote(db, 'objet', 'epee', { type: 'image/jpeg', donnees: buf(4, 5) });
    const v = await ajouterVideoNote(db, 'objet', 'epee', { images: [buf(6)], fps: 20, cote: 360 });
    const rp = mediaNoteDepuisSauvegarde(JSON.parse(JSON.stringify(mediaNoteVersSauvegarde(p))));
    const rv = mediaNoteDepuisSauvegarde(JSON.parse(JSON.stringify(mediaNoteVersSauvegarde(v))));
    expect(new Uint8Array(rp.donnees!)).toEqual(new Uint8Array([4, 5]));
    expect(new Uint8Array(rv.images![0]!)).toEqual(new Uint8Array([6]));
    db.close();
  });
});
