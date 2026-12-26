import { describe, expect, it } from 'vitest';
import { compacter, deplier, lireFichier3D, lireObj, lireMtl, nbTriangles, poser, reduire, tourner, versGlb, versNef, type Triangles } from '../src/domaine/modele3d';
import { trianglesDuVehicule } from '../src/ui/modeles3d';
import { vehiculesIntegres } from '../src/domaine/vehicules';

// 6.80 : importer un modèle 3D (Blender…), et exporter les nôtres.
/** Une sphère facettée : beaucoup de triangles. */
function sphere(n: number): Triangles {
  const p: number[] = [];
  const c: number[] = [];
  const pt = (i: number, j: number) => {
    const a = (i / n) * Math.PI * 2;
    const b = (j / n) * Math.PI;
    return [Math.sin(b) * Math.cos(a) * 3, Math.cos(b) * 3, Math.sin(b) * Math.sin(a) * 3];
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      p.push(...pt(i, j), ...pt(i + 1, j), ...pt(i + 1, j + 1), ...pt(i, j), ...pt(i + 1, j + 1), ...pt(i, j + 1));
      c.push(0.8, 0.2, 0.1, 0.8, 0.2, 0.1);
    }
  return { p: new Float32Array(p), c: new Float32Array(c) };
}

describe('Les modèles 3D', () => {
  it('un .glb exporté se relit tel quel (positions en mètres, couleurs)', () => {
    const s = sphere(8);
    const glb = versGlb(s, 2);
    const lu = lireFichier3D('boule.glb', glb);
    expect(nbTriangles(lu)).toBe(nbTriangles(s));
    expect(lu.p[3]).toBeCloseTo(s.p[3]! * 2, 4);
    expect(lu.c[0]).toBeCloseTo(0.8, 2);
    expect(lu.c[1]).toBeCloseTo(0.2, 2);
  });

  it('lit un .obj : faces en éventail, indices négatifs, couleurs du .mtl', () => {
    const mtl = lireMtl('newmtl Rouge\nKd 1 0 0\n');
    const t = lireObj('v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nusemtl Rouge\nf -4 -3 -2 -1\n', mtl);
    expect(nbTriangles(t)).toBe(2);
    expect(Array.from(t.c.slice(0, 3))).toEqual([1, 0, 0]);
  });

  it('réduit un maillage trop lourd sous la cible, en gardant sa taille', () => {
    const s = sphere(120);
    expect(nbTriangles(s)).toBeGreaterThan(20000);
    const r = reduire(s, 3000);
    expect(nbTriangles(r)).toBeLessThanOrEqual(3000);
    expect(nbTriangles(r)).toBeGreaterThan(300);
    let max = 0;
    for (const x of r.p) max = Math.max(max, Math.abs(x));
    expect(max).toBeGreaterThan(2.7);
  });

  it('pose (centré, 60 de long), tourne, se garde et se déplie', () => {
    const s = poser(sphere(6));
    let max = 0;
    for (const x of s.p) max = Math.max(max, Math.abs(x));
    expect(max).toBeCloseTo(30, 0);
    const t = tourner(s, 'vertical');
    expect(t.p[0]).toBeCloseTo(s.p[2]!);
    const m = compacter('boule.glb', s);
    expect(nbTriangles(deplier(m))).toBe(nbTriangles(s));
    expect(versNef(s).length).toBe(nbTriangles(s) * 33);
  });

  it('chaque véhicule d’origine a son modèle à exporter', () => {
    for (const v of vehiculesIntegres()) {
      const t = trianglesDuVehicule(v);
      expect(t, v.id).toBeDefined();
      expect(nbTriangles(t!)).toBeGreaterThan(100);
      const glb = versGlb(t!);
      expect(nbTriangles(lireFichier3D('x.glb', glb))).toBe(nbTriangles(t!));
    }
  });

  it('refuse les modèles compressés et les formats inconnus, avec un message à part', () => {
    const json = new TextEncoder().encode(JSON.stringify({ asset: { version: '2.0' }, extensionsRequired: ['KHR_draco_mesh_compression'] }));
    expect(() => lireFichier3D('a.gltf', json)).toThrow(/extension/);
    expect(() => lireFichier3D('a.fbx', json)).toThrow('format');
  });
});

describe('6.97 : la taille réelle', () => {
  it('le plus long côté, et un modèle remis à sa taille réelle (des mètres en unités de la Nef)', async () => {
    const { plusLongCote, poser, METRES_PAR_UNITE, LONGUEUR_MODELE } = await import('../src/domaine/modele3d');
    // Un vaisseau de 340 m de long (sur z), 150 m de large.
    const t = { p: Float32Array.from([-75, 0, -170, 75, 0, -170, 0, 40, 170]), c: Float32Array.from([1, 1, 1]) };
    expect(plusLongCote(t)).toBe(340);
    expect(plusLongCote(poser(t))).toBeCloseTo(LONGUEUR_MODELE);
    const reel = poser(t, 340 / METRES_PAR_UNITE);
    expect(plusLongCote(reel) * METRES_PAR_UNITE).toBeCloseTo(340);
  });
});
