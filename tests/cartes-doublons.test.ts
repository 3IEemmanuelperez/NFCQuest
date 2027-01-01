// 6.126.1 : une seule carte d'Atlas par donjon, même quand le donjon a oublié la sienne ; les copies vides en trop s'effacent.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { assurerCarteNature } from '../src/domaine/carteNature';
import { ajouterCarte, carteDuDonjon, nettoyerDoublonsDonjons, placerLieu } from '../src/domaine/cartes';
import { enregistrerDonjon, nouveauDonjon, type Donjon } from '../src/domaine/donjon';
import { nouvelleNature } from '../src/domaine/nature';
import { hasardAGraine } from '../src/domaine/hasard';

const image = async () => ({ type: 'image/jpeg', donnees: new Uint8Array([255, 216]).buffer, largeur: 1200, hauteur: 1200 });

describe('6.126.1 · les cartes de donjons, sans doublons', () => {
  it("le donjon oublie sa carte (une partie enregistrée par-dessus) : on retrouve la même, sans en créer une autre", async () => {
    const db = new BaseQuete(`doublons-${Math.random()}`);
    const nat = nouvelleNature(hasardAGraine(9), 65, undefined, 4)!;
    const d: Donjon = { ...nouveauDonjon({ largeur: 1, hauteur: 1, cases: 'O' }, 'Le val', 'hasard'), nature: nat };
    await enregistrerDonjon(db, d);
    const r = await assurerCarteNature(db, d, image);
    // La partie réenregistre le donjon d'avant, sans carteId.
    await enregistrerDonjon(db, d);
    expect((await assurerCarteNature(db, d, image)).carteId).toBe(r.carteId);
    expect(await db.cartes.count()).toBe(1);
    expect((await carteDuDonjon(db, 'nature', d.id))?.id).toBe(r.carteId);
  });
  it('les copies vides en trop sont effacées ; une copie où un lieu est épinglé est gardée', async () => {
    const db = new BaseQuete(`doublons-${Math.random()}`);
    const opt = { famille: 'region' as const };
    const a = await ajouterCarte(db, 'Val', 'srd', await image(), new Date('2026-12-01'), opt);
    const b = await ajouterCarte(db, 'Val 2', 'srd', await image(), new Date('2026-12-02'), opt);
    const c = await ajouterCarte(db, 'Val 3', 'srd', await image(), new Date('2026-12-03'), opt);
    for (const x of [a, b, c]) await db.cartes.update(x.id, { nature: 'dj1' });
    await db.lieux.add({ id: 'l1', nom: 'Le gué', creeLe: new Date().toISOString() } as never);
    await placerLieu(db, 'l1', c.id, { x: 0.5, y: 0.5 });
    expect(await nettoyerDoublonsDonjons(db)).toBe(2);
    expect((await db.cartes.toArray()).map((x) => x.id)).toEqual([c.id]);
  });
});
