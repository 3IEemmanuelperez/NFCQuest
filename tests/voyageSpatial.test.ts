// 6.68 : les voyages en Questaberge, de monde en monde.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { modifierLieu, preparerLieu } from '../src/domaine/jeu';
import { ASPECTS_PLANETE, TYPES_LIEU } from '../src/domaine/lieux';
import { MOYENS } from '../src/domaine/voyage';
import {
  altitude,
  DUREE_APPROCHE,
  DUREE_ARRIVEE,
  DUREE_CABINE,
  DUREE_DECOLLAGE,
  DUREE_DESCENTE,
  MONDES,
  montee,
  moyenVers,
  phaseArrivee,
  planeteNommee,
  sceneDuMonde,
  TOUCHER,
} from '../src/domaine/voyageSpatial';
import type { Scene } from '../src/domaine/paysage';

describe('6.68 · les voyages en Questaberge', () => {
  it('les durées voulues : 12 s, puis 26 s, 9 s et 73 s', () => {
    expect(DUREE_DECOLLAGE).toBe(12);
    expect([DUREE_APPROCHE, DUREE_CABINE, DUREE_DESCENTE]).toEqual([26, 9, 73]);
    expect(TOUCHER).toBe(108);
    expect(DUREE_ARRIVEE).toBeGreaterThan(TOUCHER);
  });

  it('les phases de l’arrivée se suivent', () => {
    expect(phaseArrivee(0).phase).toBe('approche');
    expect(phaseArrivee(25.9).phase).toBe('approche');
    expect(phaseArrivee(26)).toEqual({ phase: 'cabine', u: 0 });
    expect(phaseArrivee(35).phase).toBe('descente');
    expect(phaseArrivee(107.9).phase).toBe('descente');
    expect(phaseArrivee(TOUCHER)).toEqual({ phase: 'debarquement', u: 0 });
    expect(phaseArrivee(DUREE_ARRIVEE + 1).phase).toBe('fin');
  });

  it('la descente : de haut en bas, sans rebond, et posée à 73 s pile', () => {
    expect(altitude(0)).toBe(1);
    expect(altitude(DUREE_DESCENTE)).toBe(0);
    let avant = 2;
    for (let u = 0; u <= 73; u += 0.5) {
      const a = altitude(u);
      expect(a).toBeLessThanOrEqual(avant);
      avant = a;
    }
    // Elle freine : la dernière seconde descend bien moins que la première.
    expect(altitude(72) - altitude(73)).toBeLessThan((altitude(0) - altitude(1)) / 20);
  });

  it('le décollage : posé d’abord, puis parti à 12 s', () => {
    expect(montee(0)).toBe(0);
    expect(montee(2)).toBe(0);
    expect(montee(DUREE_DECOLLAGE)).toBe(1);
    expect(montee(8)).toBeGreaterThan(montee(5));
  });

  it('la planète est un type de lieu, la Questaberge un moyen de voyage', () => {
    expect(TYPES_LIEU).toContain('planete');
    expect(MOYENS).toContain('questaberge');
    for (const a of ASPECTS_PLANETE) expect(MONDES[a].filtre).toBeTruthy();
  });

  it('vers une planète, c’est la Questaberge, d’office', async () => {
    const db = new BaseQuete(`vs-${crypto.randomUUID()}`);
    const p = await preparerLieu(db, { nom: 'Ondine', type: 'planete', eau: false, planete: 'glacee' });
    const v = await preparerLieu(db, { nom: 'Bourg', type: 'village', eau: false });
    const lieux = [p, v];
    expect(planeteNommee(lieux, 'ondine')?.id).toBe(p.id);
    expect(planeteNommee(lieux, 'Bourg')).toBeUndefined();
    expect(moyenVers(planeteNommee(lieux, 'Ondine'))).toBe('questaberge');
    expect(moyenVers(planeteNommee(lieux, 'Bourg'))).toBeUndefined();
  });

  it('une planète garde son aspect ; un autre type le perd', async () => {
    const db = new BaseQuete(`vs-${crypto.randomUUID()}`);
    const p = await preparerLieu(db, { nom: 'Vulcain', type: 'planete', eau: false });
    expect(p.planete).toBe('tellurique');
    await modifierLieu(db, p.id, { planete: 'volcanique' });
    expect((await db.lieux.get(p.id))!.planete).toBe('volcanique');
    await modifierLieu(db, p.id, { type: 'village', planete: undefined });
    expect('planete' in (await db.lieux.get(p.id))!).toBe(false);
    const v = await preparerLieu(db, { nom: 'Bourg', type: 'village', eau: false, planete: 'oceane' });
    expect(v.planete).toBeUndefined();
  });

  it('le paysage d’un monde : nos plaines, sans ville ni camp', () => {
    const base: Scene = { graine: 1, terrain: 'montagne', climat: 'tempere', saison: 'ete', heure: 12, eau: false, camp: true, decor: 'village', urbain: true };
    const s = sceneDuMonde('glacee', base);
    expect(s.terrain).toBe('plaine');
    expect(s.climat).toBe('froid');
    expect(s.camp).toBe(false);
    expect(s.decor).toBeUndefined();
    expect(s.urbain).toBeUndefined();
    expect(s.heure).toBe(12);
  });
});
