// 6.61 : la Nature sur plusieurs étages d'un seul tenant, le zeppelin (amarré, posé, à bord), la carte du pays.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { assurerCarteNature, dimensionsCarteNature, largeurKmNature, versCarteNature } from '../src/domaine/carteNature';
import { enregistrerDonjon, nouveauDonjon, type Donjon } from '../src/domaine/donjon';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  dispositionNature,
  EAU,
  etageNature,
  genererPays,
  hauteursVersCsv,
  lignesDe,
  marcher,
  nouvelleNature,
  obstacleEn,
  peutSePoser,
  placerZeppelin,
  presDuZeppelin,
  type Nature,
} from '../src/domaine/nature';
import { adoucirBord, construireZeppelin, rayonEnveloppe } from '../src/ui/aerien';

describe('6.61 · la Nature sur plusieurs étages', () => {
  it('un, deux, trois ou quatre étages : un pays d’un seul tenant, rangé en carré', () => {
    expect(dispositionNature(1)).toEqual({ cols: 1, rangs: 1 });
    expect(dispositionNature(2)).toEqual({ cols: 2, rangs: 1 });
    expect(dispositionNature(4)).toEqual({ cols: 2, rangs: 2 });
    const h = hasardAGraine(4);
    expect(genererPays(65, 1, h)).toMatchObject({ largeur: 65, hauteur: 65 });
    const deux = genererPays(65, 2, h);
    expect(deux).toMatchObject({ largeur: 129, hauteur: 65 });
    expect(deux.hm).toHaveLength(129 * 65);
    expect(genererPays(65, 4, h)).toMatchObject({ largeur: 129, hauteur: 129 });
  });

  it('trois étages : le quart restant est une mer intérieure', () => {
    const p = genererPays(65, 3, hasardAGraine(8));
    let eau = 0;
    let total = 0;
    for (let y = 80; y < 129; y++)
      for (let x = 80; x < 129; x++) {
        total++;
        if (p.hm[y * 129 + x]! <= EAU) eau++;
      }
    expect(eau).toBe(total);
  });

  it('une nature de quatre étages : ses dimensions, son étage par position, son zeppelin amarré sur la terre ferme', () => {
    const nat = nouvelleNature(hasardAGraine(21), 65, undefined, 4)!;
    expect(nat).toMatchObject({ n: 129, etages: 4, cote: 65 });
    expect(lignesDe(nat)).toBe(129);
    expect(etageNature(nat, 10, 10)).toBe(0);
    expect(etageNature(nat, 100, 10)).toBe(1);
    expect(etageNature(nat, 10, 100)).toBe(2);
    expect(etageNature(nat, 100, 100)).toBe(3);
    expect(nat.zep?.pose).toBe(true);
    expect(peutSePoser(nat, nat.zep!.x, nat.zep!.y)).toBe(true);
    expect(Math.hypot(nat.zep!.x - (nat.a.x + 0.5), nat.zep!.y - (nat.a.y + 0.5))).toBeLessThan(15);
    expect(hauteursVersCsv(nat).trim().split('\n')).toHaveLength(129);
  });

  it('deux étages : une carte plus large que haute, où l’on marche jusqu’au bas sans sortir', () => {
    const nat = nouvelleNature(hasardAGraine(5), 65, undefined, 2)!;
    expect(nat.n).toBe(129);
    expect(nat.nh).toBe(65);
    expect(obstacleEn(nat.hm, nat.n, 64.5, 70.5, lignesDe(nat))).toBe('bord');
  });

  it('on passe d’un étage à l’autre à pied, sans bord entre eux', () => {
    // Un pays tout plat (des prés) : on marche de l'étage I à l'étage II.
    const n = 129;
    const nat: Nature = { n, nh: 65, etages: 2, cote: 65, hm: Array(n * 65).fill(80), a: { x: 2, y: 30 }, b: { x: 120, y: 30 }, px: 63.5, py: 30.5, dir: 0 };
    let x = nat;
    for (let k = 0; k < 3; k++) x = marcher(x, 'avancer').nat;
    expect(x.px).toBeCloseTo(66.5);
    expect(etageNature(x, x.px, x.py)).toBe(1);
  });

  it('le zeppelin : près de lui on peut embarquer ; en l’air, non', () => {
    const nat = nouvelleNature(hasardAGraine(3), 65)!;
    const z = nat.zep!;
    expect(presDuZeppelin({ ...nat, px: z.x + 1, py: z.y })).toBe(true);
    expect(presDuZeppelin({ ...nat, px: z.x + 4, py: z.y })).toBe(false);
    expect(presDuZeppelin({ ...nat, px: z.x, py: z.y, zep: { ...z, pose: false } })).toBe(false);
    expect(placerZeppelin(nat)).toEqual(z);
  });
});

describe('6.61 · le zeppelin en 3D', () => {
  it('une enveloppe en fuseau, des milliers de faces, sans valeur folle', () => {
    expect(rayonEnveloppe(0)).toBeGreaterThan(10);
    expect(rayonEnveloppe(46)).toBe(0);
    const m = construireZeppelin();
    expect(m.length % 10).toBe(0);
    expect(m.length / 10).toBeGreaterThan(5000);
    expect(m.every((v) => Number.isFinite(v))).toBe(true);
  });
  it('au bord du monde, le relief descend doucement dans la mer', () => {
    expect(adoucirBord(100, 20)).toBe(100);
    expect(adoucirBord(100, 0)).toBe(-14);
    expect(adoucirBord(100, 4)).toBeGreaterThan(-14);
    expect(adoucirBord(100, 4)).toBeLessThan(100);
  });
});

describe('6.61 · la carte du pays', () => {
  it('à l’échelle (20 m par case), des fractions qui tombent juste', () => {
    const nat = { n: 129, nh: 65 };
    expect(largeurKmNature(nat)).toBeCloseTo(2.58);
    expect(versCarteNature(nat, 64.5, 32.5)).toEqual({ x: 0.5, y: 0.5 });
    const dims = dimensionsCarteNature(nat);
    expect(dims.largeur / dims.hauteur).toBeCloseTo(129 / 65, 1);
    expect(Math.max(dims.largeur, dims.hauteur)).toBeLessThanOrEqual(2600);
  });
  it('dans l’Atlas : une carte créée une fois, sa famille « région », son échelle', async () => {
    const db = new BaseQuete('carte-nature');
    const nat = nouvelleNature(hasardAGraine(9), 65, undefined, 4)!;
    const d: Donjon = { ...nouveauDonjon({ largeur: 129, hauteur: 129, cases: 'O'.repeat(129 * 129) }, 'Les monts du Couchant', 'hasard'), nature: nat };
    await enregistrerDonjon(db, d);
    const image = async () => ({ type: 'image/jpeg', donnees: new Uint8Array([255, 216]).buffer, largeur: 1200, hauteur: 1200 });
    const r = await assurerCarteNature(db, d, image);
    expect(await db.cartes.get(r.carteId)).toMatchObject({ famille: 'region', nature: d.id, echelleKm: 2.58 });
    expect((await assurerCarteNature(db, d, image)).carteId).toBe(r.carteId);
    expect(await db.cartes.count()).toBe(1);
  });
});
