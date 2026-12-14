import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { avecObjetsPerso, listerObjetsPerso, possessionDepuisObjet, universDeLObjet } from '../src/domaine/objetsPerso';
import type { ObjetMagique, Regles } from '../src/domaine/regles';
import { effacerUnivers, exporterUnivers, importerUnivers, lireFichierUnivers, SRD } from '../src/domaine/univers';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';
import { BaseQuete } from '../src/donnees/base';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`objets-univers-${n++}`);
  await db.open();
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const objet = (id: string, nom: string, sousTitre = 'Objet merveilleux, rare'): ObjetMagique => ({ id, nom, sousTitre, blocs: [{ t: 'p', x: 'Un objet.' }] });
const fichier = () =>
  lireFichierUnivers(
    JSON.stringify({
      format: 'nfcquest-univers',
      version: 1,
      univers: { id: 'u-tasha', nom: 'Le Chaudron de Tasha', couleur: '#7a3fa0', creeLe: '2026-12-14' },
      objets: [objet('chaudron', 'Chaudron de Tasha'), objet('anneau', 'Anneau de protection', 'Anneau, rare (harmonisation requise)'), { id: '', nom: 'cassé' }],
    }),
  );

describe('les objets magiques par univers (5.5)', () => {
  it('un fichier qui n’apporte que des objets est un univers valide', () => {
    expect(fichier().objets).toHaveLength(3);
  });

  it('s’importent dans leur univers, avec un id propre à l’univers, sans toucher aux créatures', async () => {
    await importerUnivers(db, fichier());
    const perso = await listerObjetsPerso(db);
    expect(perso.map((o) => o.nom).sort()).toEqual(['Anneau de protection', 'Chaudron de Tasha']);
    expect(perso.every((o) => universDeLObjet(o) === 'u-tasha' && o.id.startsWith('u-tasha:'))).toBe(true);
    // un second import remplace, ne double pas
    await importerUnivers(db, fichier());
    expect(await listerObjetsPerso(db)).toHaveLength(2);
    expect((await exporterUnivers(db, 'u-tasha')).objets).toHaveLength(2);
  });

  it('rejoignent ceux du SRD dans l’ordre alphabétique', () => {
    const r: Regles = { chapitres: [], objets: [objet('b', 'Baguette'), objet('z', 'Zèle')] };
    const tout = avecObjetsPerso(r, [{ ...objet('u:c', 'Chaudron'), universId: 'u' }]);
    expect(tout.objets.map((o) => o.nom)).toEqual(['Baguette', 'Chaudron', 'Zèle']);
    expect(universDeLObjet(tout.objets[0]!)).toBe(SRD.id);
  });

  it('partent avec leur univers et voyagent dans la sauvegarde', async () => {
    await importerUnivers(db, fichier());
    const s = await exporterSauvegarde(db, '5.5.0');
    expect(s.objetsMagiques).toHaveLength(2);
    await effacerUnivers(db, 'u-tasha');
    expect(await listerObjetsPerso(db)).toHaveLength(0);
    await importerSauvegarde(db, s);
    expect(await listerObjetsPerso(db)).toHaveLength(2);
  });

  it('entrent dans l’inventaire : magiques, harmonisés au besoin, protections évidentes', () => {
    expect(possessionDepuisObjet(objet('a', 'Anneau de protection', 'Anneau, rare (harmonisation requise)'))).toMatchObject({
      magique: true,
      harmonisation: true,
      bonusCa: 1,
      bonusJs: 1,
    });
    expect(possessionDepuisObjet(objet('p', 'Potion de soins', 'Potion, courante'))).toMatchObject({ harmonisation: false, bonusCa: 0 });
  });
});
