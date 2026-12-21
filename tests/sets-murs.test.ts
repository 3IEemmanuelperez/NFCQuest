// 6.8 : les sets de murs dessinés.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { estMur, lireCsv, nouveauDonjon, versCsv, bloqueVue, type Cap } from '../src/domaine/donjon';
import {
  effacerTrait,
  enregistrerSet,
  exporterSet,
  homographie,
  lireFichierSet,
  listerSets,
  miroir,
  nouveauSet,
  poserTrait,
  setDepuisCsv,
  setVersLigneCsv,
  supprimerSet,
  traitPres,
  traitValable,
  type SetMurs,
} from '../src/domaine/setsMurs';
import { enTexte, exporterSauvegarde, importerSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';
import { BaseQuete } from '../src/donnees/base';
import { lignesVue } from '../src/ui/donjon';

const bases: BaseQuete[] = [];
let n = 0;
const nouvelleBase = async () => {
  const db = new BaseQuete(`sets-${n++}`);
  await db.open();
  bases.push(db);
  return db;
};
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});

const T0 = new Date('2026-12-21T20:00:00Z');
const unSet = (): SetMurs => ({
  ...nouveauSet('Pierres', T0),
  pieces: {
    mur: { face: [[0, 6, 12, 6, 1], [6, 0, 6, 12, 0]] },
    sol: { face: [[0, 0, 12, 12, 1]] },
    secret: { face: [[1, 1, 2, 2, 1]] },
    libre: { face: [[6, 2, 6, 10, 1], [3, 12, 9, 12, 1], [4, 4, 8, 4, 0]] },
  },
  nomLibre: 'Statue',
});
const partie = (csv: string, x: number, y: number, cap: Cap) => ({ ...nouveauDonjon(lireCsv(csv), 'essai', 'csv'), x, y, cap, portee: 5 });
// Un couloir nord-sud, le mur du fond à trois cases.
const COULOIR = '1,1,1,1,1\n1,1,1,1,1\n1,1,0,1,1\n1,1,0,1,1\n1,1,5,1,1\n1,1,1,1,1';

describe('les traits sur la grille', () => {
  it('poser, changer d’intensité, effacer : un trait est le même dans les deux sens', () => {
    let tr = poserTrait([], [0, 0, 12, 0, 1]);
    tr = poserTrait(tr, [12, 0, 0, 0, 0]);
    expect(tr).toEqual([[12, 0, 0, 0, 0]]);
    tr = poserTrait(tr, [3, 3, 3, 3, 1]); // un point seul n'est pas un trait
    expect(tr).toHaveLength(1);
    expect(effacerTrait(tr, [0, 0, 12, 0, 1])).toEqual([]);
  });

  it('le trait le plus proche, et le miroir', () => {
    const tr: [number, number, number, number, 0 | 1][] = [[0, 0, 12, 0, 1], [0, 6, 12, 6, 1]];
    expect(traitPres(tr, 5, 5.8)).toBe(1);
    expect(traitPres(tr, 5, 3)).toBe(-1);
    expect(miroir([[1, 2, 3, 4, 1]])).toEqual([[11, 2, 9, 4, 1]]);
  });

  it('seuls les traits dans la grille sont valables', () => {
    expect(traitValable([0, 0, 12, 12, 1])).toBe(true);
    expect(traitValable([0, 0, 13, 12, 1])).toBe(false);
    expect(traitValable([0, 0, 1.5, 12, 1])).toBe(false);
    expect(traitValable([0, 0, 1, 1, 2])).toBe(false);
  });
});

describe('la perspective', () => {
  it('l’homographie envoie les coins sur les coins, et le centre au croisement des diagonales', () => {
    const f = homographie([[10, 20], [100, 40], [100, 160], [10, 180]]);
    const proche = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));
    proche(f(0, 0), [10, 20]);
    proche(f(12, 0), [100, 40]);
    proche(f(12, 12), [100, 160]);
    proche(f(0, 12), [10, 180]);
    // Un mur vu de côté : le milieu de la grille est plus près du bord lointain qu'à mi-largeur.
    const [x] = f(6, 6);
    expect(x).toBeGreaterThan(55);
  });
});

describe('la vue du Donjon avec un set', () => {
  it('le mur du fond porte le dessin ; sans set, le fil de fer d’avant', () => {
    const d = partie(COULOIR, 2, 4, 0);
    const sans = lignesVue(d);
    const avec = lignesVue(d, [], undefined, unSet());
    expect(avec.length).toBeGreaterThan(sans.length);
    // Les traits sombres sont plus pâles.
    expect(avec.some((l) => (l[4] ?? 1) < 0.5 && (l[4] ?? 1) > 0)).toBe(true);
  });

  it('le mur libre est un mur ; sans dessin, il porte un losange', () => {
    expect(estMur('L')).toBe(true);
    expect(bloqueVue('L')).toBe(true);
    const csv = COULOIR.replace('1,1,1,1,1\n1,1,0', '1,1,14,1,1\n1,1,0');
    const d = partie(csv, 2, 4, 0);
    expect(lignesVue(d).length).toBeGreaterThan(lignesVue(partie(COULOIR, 2, 4, 0)).length);
    expect(lireCsv(versCsv(d)).cases).toBe(d.cases);
  });

  it('le passage secret prend son propre dessin', () => {
    const csv = COULOIR.replace('1,1,1,1,1\n1,1,0', '1,1,7,1,1\n1,1,0');
    const s = unSet();
    const secret = lignesVue(partie(csv, 2, 4, 0), [], undefined, s);
    const mur = lignesVue(partie(COULOIR, 2, 4, 0), [], undefined, s);
    expect(secret.length).not.toBe(mur.length);
  });
});

describe('le partage', () => {
  it('un set s’exporte et se relit, avec un nouvel identifiant ; les traits faux sont écartés', () => {
    const s = unSet();
    const f = JSON.parse(JSON.stringify(exporterSet(s)));
    f.set.pieces.mur.face.push([0, 0, 99, 0, 1], 'n’importe quoi');
    const r = lireFichierSet(f, T0);
    expect(r.id).not.toBe(s.id);
    expect(r.nom).toBe('Pierres');
    expect(r.nomLibre).toBe('Statue');
    expect(r.pieces.mur?.face).toEqual(s.pieces.mur?.face);
    expect(() => lireFichierSet({ format: 'autre' })).toThrow();
  });

  it('le set voyage dans le CSV du donjon, sur une ligne que le lecteur ignore', () => {
    const d = partie(COULOIR, 2, 4, 0);
    const csv = `${versCsv(d)}\n${setVersLigneCsv(unSet())}\n`;
    expect(lireCsv(csv).cases).toBe(d.cases);
    expect(setDepuisCsv(csv, T0)?.pieces.libre?.face).toHaveLength(3);
    expect(setDepuisCsv(versCsv(d))).toBeUndefined();
  });

  it('les sets sont dans la sauvegarde ; effacer un set rend aux donjons le set par défaut', async () => {
    const db = await nouvelleBase();
    const s = await enregistrerSet(db, unSet(), T0);
    await db.donjons.put({ ...partie(COULOIR, 2, 4, 0), setId: s.id });
    const vide = await nouvelleBase();
    await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(db, 'x')), vide.verno));
    expect((await listerSets(vide)).map((x) => x.nom)).toEqual(['Pierres']);
    await supprimerSet(db, s.id);
    expect(await listerSets(db)).toEqual([]);
    expect((await db.donjons.toArray())[0]!.setId).toBeUndefined();
  });
});
