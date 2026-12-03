import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import {
  ajouterCarte,
  carteAOuvrir,
  choisirCarte,
  dimensionsReduites,
  effacerCarte,
  lieuxDeLaCarte,
  lireImage,
  listerCartes,
  placerLieu,
  remplacerImage,
  type ImagePrete,
} from '../src/domaine/cartes';
import { declarerQuete, lireEtat } from '../src/domaine/jeu';
import type { Lieu } from '../src/domaine/lieux';
import { enTexte, exporterSauvegarde, importerSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`cartes-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const image = (largeur = 4000, hauteur = 2500): ImagePrete => ({
  type: 'image/jpeg',
  donnees: new Uint8Array([1, 2, 3]).buffer,
  largeur,
  hauteur,
});

async function lieu(id: string, nom: string): Promise<Lieu> {
  const l: Lieu = { id, nom, type: 'ville', eau: false, visites: [], creeLe: '2026-12-03T10:00:00Z' };
  await db.lieux.add(l);
  return l;
}

describe('les dimensions d’une carte importée', () => {
  it('une grande image est réduite à 4000 px, proportions gardées', () => {
    expect(dimensionsReduites(12000, 6000)).toEqual({ largeur: 4000, hauteur: 2000 });
  });
  it('une image carrée ne dépasse pas 16 millions de pixels', () => {
    const d = dimensionsReduites(8000, 8000);
    expect(d.largeur * d.hauteur).toBeLessThanOrEqual(16_000_000);
  });
  it('une petite image ne bouge pas', () => {
    expect(dimensionsReduites(1200, 800)).toEqual({ largeur: 1200, hauteur: 800 });
  });
});

describe('les cartes du monde', () => {
  it('épingler un lieu, le déplacer, le retirer', async () => {
    const c = await ajouterCarte(db, 'Toril', 'srd', image());
    await lieu('l1', 'Eauprofonde');
    await placerLieu(db, 'l1', c.id, { x: 0.3, y: 0.42 });
    expect((await lieuxDeLaCarte(db, c.id)).map((l) => [l.nom, l.position])).toEqual([['Eauprofonde', { x: 0.3, y: 0.42 }]]);

    await placerLieu(db, 'l1', c.id, { x: 1.4, y: -0.2 }); // hors de la carte : ramené au bord
    expect((await lieuxDeLaCarte(db, c.id))[0]!.position).toEqual({ x: 1, y: 0 });

    await placerLieu(db, 'l1', c.id);
    expect(await lieuxDeLaCarte(db, c.id)).toEqual([]);
  });

  it('un lieu peut avoir une épingle par carte ; effacer une carte retire les siennes', async () => {
    const toril = await ajouterCarte(db, 'Toril', 'srd', image(), new Date('2026-12-01T10:00:00Z'));
    const iwd = await ajouterCarte(db, 'Icewind Dale', 'u-iwd', image(3000, 3000), new Date('2026-12-02T10:00:00Z'));
    await lieu('l1', 'Bryn Shander');
    await placerLieu(db, 'l1', toril.id, { x: 0.2, y: 0.1 });
    await placerLieu(db, 'l1', iwd.id, { x: 0.5, y: 0.6 });

    await effacerCarte(db, toril.id);
    expect((await listerCartes(db)).map((c) => c.nom)).toEqual(['Icewind Dale']);
    expect(await lireImage(db, toril.id)).toBeUndefined();
    expect((await db.lieux.get('l1'))?.positions).toEqual({ [iwd.id]: { x: 0.5, y: 0.6 } });
  });

  it('la carte à ouvrir suit la quête suivie', async () => {
    expect(await carteAOuvrir(db)).toBeUndefined();
    const toril = await ajouterCarte(db, 'Toril', 'srd', image(), new Date('2026-12-01T10:00:00Z'));
    const iwd = await ajouterCarte(db, 'Icewind Dale', 'u-iwd', image(), new Date('2026-12-02T10:00:00Z'));
    expect(await carteAOuvrir(db)).toBe(toril.id);

    await declarerQuete(db, 'Le Dit de l’Hiver', '');
    await choisirCarte(db, iwd.id);
    expect((await lireEtat(db)).quete?.carteId).toBe(iwd.id);
    expect(await carteAOuvrir(db)).toBe(iwd.id);
  });

  it('remplacer l’image garde les épingles', async () => {
    const c = await ajouterCarte(db, 'Toril', 'srd', image());
    await lieu('l1', 'Padhiver');
    await placerLieu(db, 'l1', c.id, { x: 0.25, y: 0.3 });
    await remplacerImage(db, c.id, image(2000, 1250));
    expect((await listerCartes(db))[0]!.largeur).toBe(2000);
    expect((await lieuxDeLaCarte(db, c.id))[0]!.position).toEqual({ x: 0.25, y: 0.3 });
  });
});

describe('la sauvegarde et les cartes', () => {
  it('garde cartes et épingles, jamais les images', async () => {
    const c = await ajouterCarte(db, 'Toril', 'srd', image());
    await lieu('l1', 'Eauprofonde');
    await placerLieu(db, 'l1', c.id, { x: 0.3, y: 0.4 });
    const texte = enTexte(await exporterSauvegarde(db, 'x'));
    expect(texte).not.toContain('donnees');

    const autre = new BaseQuete(`cartes-autre-${n++}`);
    await autre.open();
    await importerSauvegarde(autre, lireSauvegarde(texte, autre.verno));
    expect((await listerCartes(autre)).map((x) => x.nom)).toEqual(['Toril']);
    expect((await lieuxDeLaCarte(autre, c.id))[0]!.position).toEqual({ x: 0.3, y: 0.4 });
    expect(await lireImage(autre, c.id)).toBeUndefined(); // à recharger depuis Fichiers
    await autre.delete();
  });

  it('restaurer sur le même téléphone garde les images déjà là', async () => {
    const c = await ajouterCarte(db, 'Toril', 'srd', image());
    const texte = enTexte(await exporterSauvegarde(db, 'x'));
    await importerSauvegarde(db, lireSauvegarde(texte, db.verno));
    expect(await lireImage(db, c.id)).toBeDefined();
  });
});
