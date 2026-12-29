import { describe, expect, it } from 'vitest';
import { auMouillage, compacter, deplier, groupeVoile, lireGltf, ordreVoile, poser, reduire, tourner, versNef } from '../src/domaine/modele3d';
import { nefVersGalion } from '../src/ui/marine';

/** Un glTF : trois triangles (une coque, une voile déployée d'ordre 2, une voile serrée d'ordre 2), avec normales. */
function fichier() {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 5, 1, 2, 5, 1, 0, 3, 1, 0, 5, 0, 2, 5, 0, 1, 5.2, 0]);
  // Des normales de sommet qui ne sont pas celles des faces (un ombrage lisse), la première à l'envers du triangle.
  const nor = new Float32Array([0, 0, -1, 0.6, 0, 0.8, 0, 0.6, 0.8, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
  const bin = new Uint8Array([...new Uint8Array(pos.buffer), ...new Uint8Array(nor.buffer)]);
  const uri = `data:application/octet-stream;base64,${btoa(String.fromCharCode(...bin))}`;
  const acc = (vue: number, o: number) => ({ bufferView: vue, byteOffset: o * 36, componentType: 5126, count: 3, type: 'VEC3' });
  return {
    buffers: [{ uri, byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteLength: 108 }, { buffer: 0, byteOffset: 108, byteLength: 108 }],
    accessors: [acc(0, 0), acc(0, 1), acc(0, 2), acc(1, 0), acc(1, 1), acc(1, 2)],
    meshes: [0, 1, 2].map((i) => ({ primitives: [{ attributes: { POSITION: i, NORMAL: i + 3 } }] })),
    nodes: [{ name: 'Coque', mesh: 0 }, { name: 'Voile.2.0', mesh: 1 }, { name: 'Ferlee.2.Grand_mat', mesh: 2 }],
    scenes: [{ nodes: [0, 1, 2] }],
  };
}

describe('6.112 · l’ombrage lisse et les voiles des navires importés', () => {
  it('lit les normales des sommets et les voiles (déployées, serrées) par le nom des objets', () => {
    const t = lireGltf(fichier() as never);
    expect(t.n).toHaveLength(27);
    expect(Array.from(t.n!.slice(3, 6)).map((x) => Math.round(x * 10) / 10)).toEqual([0.6, 0, 0.8]);
    const v = Array.from(t.voile!);
    expect(v[0]).toBe(0);
    expect(v[1]).toBeGreaterThan(0);
    expect(v[2]).toBeLessThan(0);
    expect(ordreVoile(v[1]!)).toBe(2);
    expect(ordreVoile(v[2]!)).toBe(2);
    expect(groupeVoile(v[1]!)).not.toBe(groupeVoile(v[2]!));
  });

  it('les garde dans la fiche, et les rend tels quels', () => {
    const t = poser(lireGltf(fichier() as never));
    const m = compacter('n.glb', t);
    expect(m.n).toHaveLength(27);
    expect(m.vo).toHaveLength(4);
    const d = deplier(m);
    expect(Array.from(d.voile!)).toEqual(Array.from(t.voile!));
    expect(d.n![5]).toBeCloseTo(0.8, 1);
  });

  it('la Nef prend les normales des sommets, du côté du triangle ; tourner les tourne aussi', () => {
    const t = lireGltf(fichier() as never);
    const f = versNef(t);
    // Le premier sommet : sa normale (0, 0, -1) était à l'envers du triangle (qui regarde vers +Z) : retournée.
    expect(f[5]).toBeCloseTo(1);
    expect(f[11 + 3]).toBeCloseTo(0.6);
    const r = tourner(t, 'vertical');
    expect(r.n![3]).toBeCloseTo(0.8);
    expect(r.n![5]).toBeCloseTo(-0.6);
  });

  it('au mouillage : sans les voiles déployées ; une réduction garde les voiles, pas les normales', () => {
    const t = lireGltf(fichier() as never);
    const m = auMouillage(t);
    expect(m.p.length).toBe(18);
    expect(Array.from(m.voile!).every((x) => x <= 0)).toBe(true);
    const r = reduire(t, 2);
    expect(r.n).toBeUndefined();
  });

  it('à la barre : la voile déployée se hisse à son ordre, la voile serrée s’efface', () => {
    const t = poser(lireGltf(fichier() as never), 20);
    const f = nefVersGalion(versNef(t), 1.25, t.voile);
    const ext = (sommet: number) => Array.from(f.slice(sommet * 14 + 10, sommet * 14 + 14));
    expect(ext(0)).toEqual([0, 0, 0, 0]);
    expect(ext(3)[0]).toBe(2);
    // Son haut : le plus haut sommet de la voile.
    expect(ext(3)[1]).toBeCloseTo(Math.max(f[3 * 14 + 1]!, f[4 * 14 + 1]!, f[5 * 14 + 1]!));
    expect(ext(6)[0]).toBe(-2);
  });
});
