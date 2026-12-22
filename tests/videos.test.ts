import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { lireImage } from '../src/domaine/images';
import { avecVideo, enregistrerVideo, FONDU_MIN, fonduMax, imageAuTemps, lireVideo, oublierVideo, reglerVideo, retirerMedia } from '../src/domaine/videos';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';

let db: BaseQuete;
beforeEach(async () => {
  db = new BaseQuete(`videos-${Math.random()}`);
  await db.open();
});

const images = (n: number) => Array.from({ length: n }, (_, i) => new Uint8Array([i, 1, 2]).buffer);

describe('6.31 · les courtes vidéos', () => {
  it('une fois : s’arrête sur la dernière image ; en boucle simple : recommence', () => {
    expect(imageAuTemps(0, 40, 20, 'non', 0.5).a).toBe(0);
    expect(imageAuTemps(10, 40, 20, 'non', 0.5).a).toBe(39);
    expect(imageAuTemps(2, 40, 20, 'simple', 0.5).a).toBe(0);
    expect(imageAuTemps(1.95, 40, 20, 'simple', 0.5).a).toBe(39);
  });

  it('boucle fondue : la fin se fond dans le début, sans saut à la couture', () => {
    const n = 40, fps = 20, d = 10; // 0,5 s de fondu → 10 images ; un tour : 30 images
    // Au début d'un tour : surtout la fin (image 30), le début (image 0) à peine.
    const debut = imageAuTemps(0, n, fps, 'fondue', 0.5);
    expect(debut).toEqual({ a: n - d, b: 0, w: 0 });
    // Au milieu du fondu : moitié-moitié.
    const milieu = imageAuTemps(5 / fps, n, fps, 'fondue', 0.5);
    expect(milieu.a).toBe(35);
    expect(milieu.b).toBe(5);
    expect(milieu.w).toBeCloseTo(0.5);
    // Après le fondu : la vidéo seule.
    expect(imageAuTemps(15 / fps, n, fps, 'fondue', 0.5)).toEqual({ a: 15, w: 0 });
    // La dernière image d'un tour (29) est suivie de 30 (mêlée de 0) : des images voisines, donc sans saut.
    expect(imageAuTemps(29 / fps, n, fps, 'fondue', 0.5).a).toBe(29);
    expect(imageAuTemps(30 / fps, n, fps, 'fondue', 0.5).a).toBe(30);
    // Et à la fin du fondu, l'image montrée (9 presque pleine) enchaîne sur 10.
    const fin = imageAuTemps(9.99 / fps, n, fps, 'fondue', 0.5);
    expect(fin.b).toBe(9);
    expect(fin.w).toBeGreaterThan(0.95);
  });

  it('le fondu ne dépasse jamais la moitié de la vidéo', () => {
    expect(fonduMax(40, 20)).toBe(1);
    expect(fonduMax(20, 20)).toBe(0.5);
    const r = imageAuTemps(0, 20, 20, 'fondue', 5);
    expect(r.a).toBe(10);
  });

  it('range la vidéo, sa première image comme photo, et ses réglages', async () => {
    await enregistrerVideo(db, 'heros', 'safa', { images: images(40), fps: 20, cote: 360 });
    const v = (await lireVideo(db, 'heros', 'safa'))!;
    expect(v.boucle).toBe('fondue');
    expect(v.fondu).toBe(0.5);
    expect(new Uint8Array((await lireImage(db, 'heros', 'safa'))!.donnees)[0]).toBe(0);
    await reglerVideo(db, 'heros', 'safa', { boucle: 'non', fondu: 9 });
    const r = (await lireVideo(db, 'heros', 'safa'))!;
    expect(r.boucle).toBe('non');
    expect(r.fondu).toBe(1);
    await reglerVideo(db, 'heros', 'safa', { fondu: 0 });
    expect((await lireVideo(db, 'heros', 'safa'))!.fondu).toBe(FONDU_MIN);
    expect(await avecVideo(db, 'heros')).toEqual(new Set(['safa']));
  });

  it('une photo prend la place de la vidéo ; retirer efface tout', async () => {
    await enregistrerVideo(db, 'moment', 'e1', { images: images(30), fps: 20, cote: 360 });
    await oublierVideo(db, 'moment', 'e1');
    expect(await lireVideo(db, 'moment', 'e1')).toBeUndefined();
    expect(await lireImage(db, 'moment', 'e1')).toBeDefined();
    await enregistrerVideo(db, 'creature', 'ogre', { images: images(30), fps: 20, cote: 360 });
    await retirerMedia(db, 'creature', 'ogre');
    expect(await lireVideo(db, 'creature', 'ogre')).toBeUndefined();
    expect(await lireImage(db, 'creature', 'ogre')).toBeUndefined();
  });

  it('part et revient avec la sauvegarde', async () => {
    await enregistrerVideo(db, 'lieu', 'col', { images: images(25), fps: 20, cote: 360 });
    await reglerVideo(db, 'lieu', 'col', { boucle: 'simple' });
    const s = await exporterSauvegarde(db, 'x');
    expect(s.videos?.length).toBe(1);
    const db2 = new BaseQuete(`videos-${Math.random()}`);
    await db2.open();
    await importerSauvegarde(db2, JSON.parse(JSON.stringify(s)));
    const v = (await lireVideo(db2, 'lieu', 'col'))!;
    expect(v.images).toHaveLength(25);
    expect(v.boucle).toBe('simple');
    expect(new Uint8Array(v.images[7]!)[0]).toBe(7);
  });
});
