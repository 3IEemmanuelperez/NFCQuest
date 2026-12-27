import { describe, expect, it } from 'vitest';
import { compacter, deplier, foyersEmissifs, lireFichier3D, lireObj, lireMtl, nbTriangles, poser, reduire, tourner, versGlb, versNef, type Triangles } from '../src/domaine/modele3d';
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

describe('6.98 : les intérieurs importés', () => {
  it('lit les vitres, les lumières et les caméras (points de vue) d’un glTF', async () => {
    const { lireGltf, compacterInterieur, vuesInterieur } = await import('../src/domaine/modele3d');
    const { geometrieImportee, vueVersRepere } = await import('../src/ui/interieur');
    // Trois triangles (un par matière), et une caméra à 1,2 m de haut qui regarde vers la proue (+Z), tournée d'un demi-tour.
    const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 2, 1, 0, 2, 0, 1, 2]);
    const bin = new Uint8Array(pos.buffer);
    const uri = `data:application/octet-stream;base64,${btoa(String.fromCharCode(...bin))}`;
    const vue = (o: number) => ({ bufferView: 0, byteOffset: o * 36, componentType: 5126, count: 3, type: 'VEC3' });
    const json = {
      buffers: [{ uri, byteLength: bin.length }],
      bufferViews: [{ buffer: 0, byteLength: bin.length }],
      accessors: [vue(0), vue(1), vue(2)],
      materials: [
        { pbrMetallicRoughness: { baseColorFactor: [0.5, 0.5, 0.5, 1] } },
        { pbrMetallicRoughness: { baseColorFactor: [0.8, 0.9, 1, 0.15] }, alphaMode: 'BLEND' },
        { pbrMetallicRoughness: { baseColorFactor: [0, 0, 0, 1] }, emissiveFactor: [0.2, 1, 0.3] },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }, { attributes: { POSITION: 1 }, material: 1 }, { attributes: { POSITION: 2 }, material: 2 }] }],
      cameras: [{ type: 'perspective' }],
      nodes: [{ mesh: 0 }, { name: 'Vue 1 Siège', camera: 0, translation: [0, 1.2, 0], rotation: [0, 1, 0, 0] }],
      scenes: [{ nodes: [0, 1] }],
    };
    const t = lireGltf(json as never);
    expect(Array.from(t.k!)).toEqual([0, 1, 2]);
    expect(t.vues).toHaveLength(1);
    expect(t.vues![0]!.pos).toEqual([0, 1.2, 0]);
    expect(t.vues![0]!.dir[2]).toBeCloseTo(1);
    const i = compacterInterieur('i.glb', t);
    expect(i.vues[0]!.nom).toBe('Vue 1 Siège');
    const g = geometrieImportee(i);
    expect(g.opaque.length).toBe(2 * 3 * 10);
    expect(g.verre.length).toBe(3 * 10);
    // Dans notre repère : la proue (glTF +Z) devient l'avant (x).
    expect(vueVersRepere([0, 0, 1])).toEqual([1, 0, -0]);
    // Sans caméra : un point de vue au milieu, à hauteur d'yeux.
    expect(vuesInterieur({ ...i, vues: [] })).toHaveLength(1);
  });
});

describe('6.100 : les réacteurs qui luisent', () => {
  it('garde les triangles émissifs, les fait luire, et pose les halos sur eux', () => {
    // Trois triangles : une coque au milieu, et deux réacteurs bleus à la poupe (z négatif), à gauche et à droite.
    const tri = (x: number, z: number) => [x, 0, z, x + 1, 0, z, x, 1, z];
    const t = { p: Float32Array.from([...tri(0, 5), ...tri(-6, -10), ...tri(6, -10)]), c: Float32Array.from([0.5, 0.5, 0.5, 0.3, 0.6, 1, 0.3, 0.6, 1]), k: Uint8Array.from([0, 2, 2]) };
    const m = compacter('v.glb', poser(t));
    expect(m.e).toEqual([1, 2]);
    const d = deplier(m);
    expect(Array.from(d.k!)).toEqual([0, 2, 2]);
    const f = versNef(d);
    expect(f[9]).toBe(0);
    expect(f[33 + 9]).toBe(1);
    const foyers = foyersEmissifs(d)!;
    expect(foyers.centres).toHaveLength(2);
    expect(foyers.centres[0]![0]).toBeLessThan(0);
    expect(foyers.centres[1]![0]).toBeGreaterThan(0);
    expect(foyers.couleur[2]).toBeGreaterThan(0.9);
    // Sans émissif : rien ne change (pas de champ e, pas de foyers).
    const sans = compacter('s.glb', { p: t.p, c: t.c });
    expect(sans.e).toBeUndefined();
    expect(foyersEmissifs(deplier(sans))).toBeUndefined();
  });
});

describe('6.104 : un halo par tuyère', () => {
  it('onze tuyères en trois rangées : onze foyers', () => {
    const p: number[] = [];
    const xs = [[-18, -6, 6, 18], [-12, 0, 12], [-18, -6, 6, 18]];
    xs.forEach((row, j) => row.forEach((x) => p.push(x - 1, j * 10 - 1, -50, x + 1, j * 10 - 1, -50, x, j * 10 + 1, -50)));
    const n = p.length / 9;
    const f = foyersEmissifs({ p: Float32Array.from(p), c: new Float32Array(n * 3).fill(0.5), k: new Uint8Array(n).fill(2) })!;
    expect(f.centres).toHaveLength(11);
  });
});
