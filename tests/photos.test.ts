import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { declarerQuete, lireEtat, traiterTap } from '../src/domaine/jeu';
import {
  cadrerPhoto,
  depuisBase64,
  enregistrerPhoto,
  journeeDeLaVeille,
  lirePhoto,
  retirerPhoto,
  versBase64,
} from '../src/domaine/photos';
import { enTexte, exporterSauvegarde, importerSauvegarde, lireSauvegarde, SauvegardeInvalide } from '../src/donnees/sauvegarde';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`photos-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

function horloge(debut = '2026-12-03T08:00:00Z') {
  let t = new Date(debut).getTime();
  return () => new Date((t += 60_000));
}

const octets = Array.from({ length: 70_000 }, (_, i) => (i * 37) % 256); // plus grand qu'un morceau de 32 Ko
const image = () => ({ type: 'image/jpeg', donnees: new Uint8Array(octets).buffer, largeur: 1600, hauteur: 1200 });

describe('la photo du jour', () => {
  it('une par journée : prise, cadrée, remplacée, retirée', async () => {
    const h = horloge();
    await declarerQuete(db, 'Le Dit de l’Hiver', '', h());
    const j = (await lireEtat(db)).journee!.id;

    await enregistrerPhoto(db, j, image(), h());
    expect((await lirePhoto(db, j))?.cadrage).toEqual({ x: 0.5, y: 0.5 });

    await cadrerPhoto(db, j, { x: 0.5, y: 1.3 }); // hors bornes : ramené
    expect((await lirePhoto(db, j))?.cadrage).toEqual({ x: 0.5, y: 1 });

    await enregistrerPhoto(db, j, { ...image(), largeur: 800 }, h());
    expect((await lirePhoto(db, j))?.largeur).toBe(800);
    expect((await lirePhoto(db, j))?.cadrage).toEqual({ x: 0.5, y: 0.5 });

    await retirerPhoto(db, j);
    expect(await lirePhoto(db, j)).toBeUndefined();
  });

  it('la veille se retrouve pour « Précédemment… »', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const jour1 = (await lireEtat(db)).journee!.id;
    expect(await journeeDeLaVeille(db)).toBeUndefined();
    await traiterTap(db, 'crepuscule', h());
    await traiterTap(db, 'aube', h());
    expect(await journeeDeLaVeille(db)).toBe(jour1);
  });

  it('base64 : aller et retour sans perte', () => {
    const b = new Uint8Array(octets).buffer;
    expect(new Uint8Array(depuisBase64(versBase64(b)))).toEqual(new Uint8Array(b));
  });
});

describe('la sauvegarde emporte les photos', () => {
  it('export, puis restauration ailleurs : la photo revient, octet pour octet, avec son cadrage', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const j = (await lireEtat(db)).journee!.id;
    await enregistrerPhoto(db, j, image(), h());
    await cadrerPhoto(db, j, { x: 0.5, y: 0.2 });

    const texte = enTexte(await exporterSauvegarde(db, 'x'));
    const autre = new BaseQuete(`photos-autre-${n++}`);
    await autre.open();
    await importerSauvegarde(autre, lireSauvegarde(texte, autre.verno));
    const p = await lirePhoto(autre, j);
    expect(p?.cadrage).toEqual({ x: 0.5, y: 0.2 });
    expect(new Uint8Array(p!.donnees)).toEqual(new Uint8Array(octets));
    await autre.delete();
  });

  it('une partie « photos » abîmée est refusée', async () => {
    const s = JSON.parse(enTexte(await exporterSauvegarde(db, 'x')));
    expect(() => lireSauvegarde(JSON.stringify({ ...s, photos: [{ journeeId: 'j' }] }), db.verno)).toThrow(SauvegardeInvalide);
  });
});
