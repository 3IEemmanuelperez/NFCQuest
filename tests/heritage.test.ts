import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { aLeguer, heritageDe, heriter } from '../src/domaine/heritage';
import { ajouterPhotoNote, ajouterVideoNote, mediasDeLaNote, retirerMediaNote } from '../src/domaine/mediasNotes';
import { ecrireNote, lireNote } from '../src/domaine/notes';
import { enregistrerPortrait, lirePortrait } from '../src/domaine/portraits';
import { enregistrerVideo, lireVideo } from '../src/domaine/videos';

const octets = () => new Uint8Array([255, 216, 7]).buffer;

describe('6.54 · l’héritage d’une créature faite « à partir de »', () => {
  it('rien à léguer : pas de question', async () => {
    const db = new BaseQuete('heritage-vide');
    expect(aLeguer(await heritageDe(db, 'srd-gobelin'))).toBe(false);
  });

  it('portrait, vidéo de fiche, note et album : tout est copié, le modèle garde les siens', async () => {
    const db = new BaseQuete('heritage-1');
    await enregistrerPortrait(db, 'loup', { type: 'image/jpeg', donnees: octets() });
    await enregistrerVideo(db, 'creature', 'loup', { images: [octets(), octets()], fps: 20, cote: 8 });
    await ecrireNote(db, 'creature', 'loup', 'Vu dans la forêt de Brume');
    await ajouterPhotoNote(db, 'creature', 'loup', { type: 'image/jpeg', donnees: octets() });
    await ajouterVideoNote(db, 'creature', 'loup', { images: [octets()], fps: 20, cote: 8 });
    const dispo = await heritageDe(db, 'loup');
    expect(dispo).toEqual({ portrait: true, video: true, note: true, medias: 2 });

    await heriter(db, 'loup', 'perso-loup-noir');
    expect((await lirePortrait(db, 'perso-loup-noir'))?.creatureId).toBe('perso-loup-noir');
    expect((await lireVideo(db, 'creature', 'perso-loup-noir'))?.images).toHaveLength(2);
    expect((await lireNote(db, 'creature', 'perso-loup-noir'))?.texte).toBe('Vu dans la forêt de Brume');
    const album = await mediasDeLaNote(db, 'creature', 'perso-loup-noir');
    expect(album.map((m) => m.sorte).sort()).toEqual(['photo', 'video']);

    // Des copies : retirer un média de l'héritière ne touche pas le modèle.
    await retirerMediaNote(db, album[0]!.id);
    expect(await mediasDeLaNote(db, 'creature', 'loup')).toHaveLength(2);
    expect(await lirePortrait(db, 'loup')).toBeDefined();
  });
});
