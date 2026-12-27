// 6.102 : les vaisseaux autonomes du Garage : on les croise près des stations, toujours aux mêmes endroits.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { croisieres, positionCroisiere, type Station } from '../src/domaine/espace';
import { BaseQuete } from '../src/donnees/base';
import { enregistrerVehicule, lireVehicule, nouveauVehicule } from '../src/domaine/vehicules';

const st = (i: number): Station => ({ id: `s${i}`, nom: 'S', autour: 'p', pos: [i * 1000, 0, 500], port: [i * 1000, 0, 501] });

describe('6.102 : les vaisseaux autonomes', () => {
  it('le même système a toujours les mêmes, environ trois sur quatre', () => {
    const autonomes = Array.from({ length: 400 }, (_, i) => ({ id: `v${i}`, longueur: 3036 }));
    const a = croisieres({ graine: 42, stations: [st(1), st(2)] }, autonomes);
    const b = croisieres({ graine: 42, stations: [st(1), st(2)] }, autonomes);
    expect(a).toEqual(b);
    expect(a.length / 400).toBeGreaterThan(0.65);
    expect(a.length / 400).toBeLessThan(0.85);
    expect(croisieres({ graine: 42, stations: [] }, autonomes)).toEqual([]);
  });
  it('tourne autour de sa station, sur sa boucle, le regard le long du chemin', () => {
    const [c] = croisieres({ graine: 7, stations: [st(3)] }, Array.from({ length: 20 }, (_, i) => ({ id: `x${i}`, longueur: 30 })));
    for (const t of [0, 1000, 50_000]) {
      const { pos, avant, haut } = positionCroisiere(c!, t);
      const d = Math.hypot(pos[0] - c!.centre[0], pos[1] - c!.centre[1], pos[2] - c!.centre[2]);
      expect(d).toBeCloseTo(c!.rayon, 6);
      const r = [pos[0] - c!.centre[0], pos[1] - c!.centre[1], pos[2] - c!.centre[2]];
      expect(Math.abs(r[0]! * avant[0] + r[1]! * avant[1] + r[2]! * avant[2])).toBeLessThan(1e-6);
      expect(haut[1]).toBeGreaterThan(0);
    }
    // Lentement : moins de 100 m/s.
    const p0 = positionCroisiere(c!, 0).pos;
    const p1 = positionCroisiere(c!, 1).pos;
    expect(Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])).toBeLessThan(0.1);
  });
  it('le Garage garde la case « autonome »', async () => {
    const db = new BaseQuete(`auto-${crypto.randomUUID()}`);
    const v = await enregistrerVehicule(db, { ...nouveauVehicule(), nom: 'Cube', famille: 'spatial', autonome: true });
    expect((await lireVehicule(db, v.id))?.autonome).toBe(true);
  });
});
