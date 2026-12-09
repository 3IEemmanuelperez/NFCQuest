import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, importerSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';
import { nouveauHeros } from '../src/domaine/heros';
import { chargerSorts, effetDuSort } from '../src/domaine/sorts';
import {
  chargerGrimoireComplet,
  effacerSort,
  enregistrerSort,
  lireUniversSorts,
  nouveauSort,
  sortDepuis,
  universDuSort,
} from '../src/domaine/sortsPerso';
import { effacerUnivers, enregistrerUnivers, exporterUnivers, importerUnivers, lireFichierUnivers, nouvelleSaisie, SRD } from '../src/domaine/univers';

let n = 0;
const nouvelle = () => new BaseQuete(`sorts-perso-${n++}`);
const dragons = { id: 'u-dragons', nom: 'Dragons', couleur: '#c0563f', creeLe: '2026-12-09' };

describe('les sorts à soi', () => {
  it('« à partir de » la Boule de feu : une copie à son nom, avec les mêmes dés, l’original intact', async () => {
    const g = await chargerSorts();
    const bdf = g.parId.get('boule-de-feu')!;
    const copie = { ...sortDepuis(bdf, dragons.id), nom: 'Boule de feu noire' };
    expect(copie.id).not.toBe(bdf.id);
    expect(copie.universId).toBe(dragons.id);
    expect(effetDuSort(copie, 3, 5, 0)!.libelle).toBe(effetDuSort(bdf, 3, 5, 0)!.libelle);
    expect(effetDuSort(copie, 5, 9, 0)!.libelle).toBe('10d6 feu');
    expect(bdf.nom).toBe('Boule de feu');
    expect(bdf.universId).toBeUndefined();
  });

  it('un sort neuf : ses dés montent avec l’emplacement, ses rayons aussi', () => {
    const s = {
      ...nouveauSort(dragons.id),
      nom: 'Lance de givre',
      niveau: 2,
      effet: { lignes: [{ des: '3d8', bonus: 0, type: 'froid', parNiveau: '1d8' }], fois: 2, foisParNiveau: 1 },
    };
    expect(effetDuSort(s, 2, 3, 0)!.libelle).toBe('2 × (3d8 froid)');
    expect(effetDuSort(s, 4, 7, 0)!.libelle).toBe('4 × (5d8 froid)');
  });

  it('un sort mineur de soins avec paliers et modificateur', () => {
    const s = {
      ...nouveauSort(dragons.id),
      niveau: 0,
      effet: { lignes: [{ des: '1d4', bonus: 0, type: '', parNiveau: '' }], soins: true, paliers: true, mod: true },
    };
    expect(effetDuSort(s, 0, 1, 3)!.libelle).toBe('1d4 + 3 soins');
    expect(effetDuSort(s, 0, 11, 3)!.libelle).toBe('3d4 + 3 soins');
  });

  it('enregistré, il rejoint le grimoire ; effacé, il quitte celui des héros', async () => {
    const db = nouvelle();
    await enregistrerUnivers(db, dragons);
    const s = await enregistrerSort(db, { ...nouveauSort(dragons.id), nom: '  Souffle ardent ', texte: ['Un souffle.', '  '] });
    expect(s.nom).toBe('Souffle ardent');
    expect(s.texte).toEqual(['Un souffle.']);
    const g = await chargerGrimoireComplet(db);
    expect(g.parId.get(s.id)?.nom).toBe('Souffle ardent');
    expect(universDuSort(g.parId.get(s.id)!)).toBe(dragons.id);
    expect(g.sorts.length).toBe((await chargerSorts()).sorts.length + 1);

    const h = nouveauHeros('h1', new Date());
    await db.heros.put({ ...h, nom: 'Ysolde', grimoire: { ...h.grimoire, prepares: [s.id, 'boule-de-feu'], concentration: s.id } });
    await effacerSort(db, s.id);
    const apres = (await db.heros.get('h1'))!;
    expect(apres.grimoire.prepares).toEqual(['boule-de-feu']);
    expect(apres.grimoire.concentration).toBeUndefined();
    expect((await chargerGrimoireComplet(db)).parId.has(s.id)).toBe(false);
  });

  it('les héros apprennent les sorts du SRD seul par défaut', async () => {
    expect(await lireUniversSorts(nouvelle())).toEqual([SRD.id]);
  });

  it('un univers partagé emporte ses sorts ; effacé, il les efface', async () => {
    const db = nouvelle();
    await enregistrerUnivers(db, dragons);
    const s = await enregistrerSort(db, { ...nouveauSort(dragons.id), nom: 'Écailles de bronze' });
    const fichier = await exporterUnivers(db, dragons.id);
    expect(fichier.sorts?.map((x) => x.nom)).toEqual(['Écailles de bronze']);

    const autre = nouvelle();
    await importerUnivers(autre, JSON.parse(JSON.stringify(fichier)));
    expect((await chargerGrimoireComplet(autre)).parId.get(s.id)?.universId).toBe(dragons.id);

    const h = nouveauHeros('h2', new Date());
    await autre.heros.put({ ...h, grimoire: { ...h.grimoire, livre: [s.id, 'armure-de-mage'] } });
    await effacerUnivers(autre, dragons.id);
    expect(await autre.sorts.count()).toBe(0);
    expect((await autre.heros.get('h2'))!.grimoire.livre).toEqual(['armure-de-mage']);
  });

  it('la sauvegarde garde les sorts', async () => {
    const db = nouvelle();
    await enregistrerUnivers(db, dragons);
    await enregistrerSort(db, { ...nouveauSort(dragons.id), nom: 'Rugissement' });
    const s = await exporterSauvegarde(db, 'test');
    const relue = lireSauvegarde(JSON.stringify(s), db.verno);
    const autre = nouvelle();
    await importerSauvegarde(autre, relue);
    expect((await autre.sorts.toArray()).map((x) => x.sort.nom)).toEqual(['Rugissement']);
  });

  it('un livre de sorts s’ajoute à un univers sans toucher à ses créatures, et inversement', async () => {
    const db = nouvelle();
    const creatures = { format: 'nfcquest-univers', version: 1, univers: dragons, creatures: [{ id: 'dr-x', saisie: { ...nouvelleSaisie(dragons.id), nom: 'Vouivre pâle' } }] };
    await importerUnivers(db, lireFichierUnivers(JSON.stringify(creatures)));
    const livre = { format: 'nfcquest-univers', version: 1, univers: dragons, sorts: [{ ...nouveauSort(dragons.id), nom: 'Souffle des profondeurs' }] };
    const f = lireFichierUnivers(JSON.stringify(livre));
    expect(f.creatures).toEqual([]);
    expect(await importerUnivers(db, f)).toBe(0);
    expect(await db.creatures.count()).toBe(1);
    expect(await db.sorts.count()).toBe(1);
    // réimporter les créatures garde les sorts
    await importerUnivers(db, lireFichierUnivers(JSON.stringify(creatures)));
    expect(await db.sorts.count()).toBe(1);
    expect(() => lireFichierUnivers(JSON.stringify({ format: 'nfcquest-univers', version: 1, univers: dragons }))).toThrow();
  });
});
