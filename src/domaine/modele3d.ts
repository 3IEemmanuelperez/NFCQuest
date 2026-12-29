// 6.80 : les modèles 3D. On importe un objet fait dans Blender (ou ailleurs), exporté en glTF (.glb, ou .gltf avec
// son .bin) ou en OBJ (avec son .mtl) : on en tire des triangles colorés (une couleur par triangle : celle de ses
// sommets, ou de sa matière ; pas de textures), on le réduit s'il a trop de faces, on le pose dans notre repère
// (x à droite, y en haut, z vers la proue), et on le garde avec la fiche du véhicule. Et l'inverse : nos modèles
// partent en .glb, que Blender ouvre avec leurs couleurs.

/** Des triangles : 9 nombres par triangle (trois sommets), et une couleur (r, v, b de 0 à 1) par triangle. */
export interface Triangles {
  p: Float32Array;
  c: Float32Array;
  /** 6.98 : la sorte de chaque triangle (0 : opaque, 1 : verre, 2 : lumière), si le fichier le dit. */
  k?: Uint8Array;
  /** 6.98 : les points de vue (les caméras, ou les objets « Vue… » du fichier), dans son repère glTF. */
  vues?: Vue3D[];
  /** 6.112 : les normales des sommets (9 nombres par triangle), si le fichier les donne : un ombrage lisse. */
  n?: Float32Array;
  /** 6.112 : les voiles d'un navire, par triangle : 0 rien ; groupe × 4 + ordre pour une voile déployée (objet
   * « Voile.<ordre>… » du fichier) ; son opposé pour une voile serrée (« Ferlee.<ordre>… »). */
  voile?: Int16Array;
}

/** 6.112 : le code d'une voile : son ordre (1 à 3 : l'allure où elle se hisse), son groupe (une voile = un groupe). */
export const ordreVoile = (code: number) => Math.abs(code) & 3;
export const groupeVoile = (code: number) => Math.abs(code) >> 2;

/** 6.98 : un point de vue d'un intérieur : où l'on se tient, vers où l'on regarde (glTF : Y en haut, Z la proue). */
export interface Vue3D {
  nom: string;
  pos: [number, number, number];
  dir: [number, number, number];
}

/** 6.98 : un intérieur importé, à part du vaisseau : en mètres, tel qu'il a été fait. */
export interface Interieur3D {
  nom: string;
  p: number[];
  c: number[];
  /** 0 : opaque, 1 : verre (on voit au travers), 2 : lumière (écrans, voyants, plafonniers). */
  k: number[];
  vues: Vue3D[];
}

/** Un modèle importé, tel que la fiche le garde : compact (positions arrondies, couleurs en 0 à 255). */
export interface Modele3D {
  /** Le nom du fichier d'où il vient. */
  nom: string;
  /** 9 nombres par triangle, en unités de la Nef (le plus long côté fait LONGUEUR_MODELE). */
  p: number[];
  /** 3 entiers par triangle, de 0 à 255. */
  c: number[];
  /** 6.100 : les triangles qui brillent d'eux-mêmes (matière émissive : les réacteurs, les feux), par leur rang. */
  e?: number[];
  /** 6.112 : les normales des sommets, de -127 à 127 (9 entiers par triangle) : l'ombrage lisse. */
  n?: number[];
  /** 6.112 : les voiles : des paires [rang du triangle, code]. */
  vo?: number[];
}

/** Un véhicule de bonne taille, pour les cinématiques : son plus long côté (une unité de la Nef vaut 1,25 m). */
export const LONGUEUR_MODELE = 60;
/** Au-delà, on réduit le maillage à l'import ; 6.110 : jusqu'à la limite même (on ne dénature pas un modèle qui la
 * dépasse à peine). */
export const TRIANGLES_MAX = 30000;
export const TRIANGLES_VISES = TRIANGLES_MAX;

export const nbTriangles = (t: Triangles) => t.p.length / 9;

// ------------------------------------------------------------------ glTF (.glb et .gltf)

interface Gltf {
  asset?: { version?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: { name?: string; mesh?: number; camera?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes?: { primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[] }[];
  accessors?: { bufferView?: number; byteOffset?: number; componentType: number; normalized?: boolean; count: number; type: string }[];
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
  buffers?: { uri?: string; byteLength: number }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[] }; emissiveFactor?: number[]; alphaMode?: string; extensions?: { KHR_materials_emissive_strength?: { emissiveStrength?: number } } }[];
  extensionsRequired?: string[];
}

type M4 = number[];
const IDENTITE: M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mult(a: M4, b: M4): M4 {
  const o = new Array<number>(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i]! * b[j * 4 + k]!;
  return o;
}
function trs(n: { matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }): M4 {
  if (n.matrix?.length === 16) return n.matrix;
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (y! * y! + z! * z!)) * sx!, 2 * (x! * y! + z! * w!) * sx!, 2 * (x! * z! - y! * w!) * sx!, 0,
    2 * (x! * y! - z! * w!) * sy!, (1 - 2 * (x! * x! + z! * z!)) * sy!, 2 * (y! * z! + x! * w!) * sy!, 0,
    2 * (x! * z! + y! * w!) * sz!, 2 * (y! * z! - x! * w!) * sz!, (1 - 2 * (x! * x! + y! * y!)) * sz!, 0,
    tx!, ty!, tz!, 1,
  ];
}
const TAILLE_TYPE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Lire un buffer encodé dans l'URI (data:…;base64,…). */
function base64(uri: string): Uint8Array {
  const b = uri.slice(uri.indexOf(',') + 1);
  const bin = atob(b);
  const o = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
  return o;
}

/**
 * Les triangles d'un glTF : son JSON et ses buffers (celui du .glb, ou les fichiers .bin donnés à côté, par nom).
 * Les maillages compressés (Draco, meshopt) ne se lisent pas : une erreur le dit.
 */
export function lireGltf(json: Gltf, binaire?: Uint8Array, fichiers: Record<string, Uint8Array> = {}): Triangles {
  const req = (json.extensionsRequired ?? []).filter((e) => e !== 'KHR_materials_unlit');
  if (req.length) throw new Error(`extension:${req.join(',')}`);
  const buffers = (json.buffers ?? []).map((b, i) => {
    if (!b.uri) {
      if (i === 0 && binaire) return binaire;
      throw new Error('buffer');
    }
    if (b.uri.startsWith('data:')) return base64(b.uri);
    const nom = decodeURIComponent(b.uri.split('/').pop()!);
    const f = fichiers[nom] ?? Object.entries(fichiers).find(([k]) => k.toLowerCase() === nom.toLowerCase())?.[1];
    if (!f) throw new Error(`fichier:${nom}`);
    return f;
  });
  /** Les valeurs d'un accesseur, en flottants (normalisées si besoin). */
  const lire = (ia: number): { v: Float32Array; n: number } => {
    const a = json.accessors![ia]!;
    const n = TAILLE_TYPE[a.type] ?? 1;
    const out = new Float32Array(a.count * n);
    if (a.bufferView === undefined) return { v: out, n };
    const bv = json.bufferViews![a.bufferView]!;
    const buf = buffers[bv.buffer]!;
    const octets = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType] ?? 4;
    const pas = bv.byteStride || octets * n;
    const vue = new DataView(buf.buffer, buf.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0));
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < n; k++) {
        const o = i * pas + k * octets;
        let x: number;
        switch (a.componentType) {
          case 5126: x = vue.getFloat32(o, true); break;
          case 5125: x = vue.getUint32(o, true); break;
          case 5123: x = vue.getUint16(o, true); if (a.normalized) x /= 65535; break;
          case 5122: x = vue.getInt16(o, true); if (a.normalized) x = Math.max(-1, x / 32767); break;
          case 5121: x = vue.getUint8(o); if (a.normalized) x /= 255; break;
          default: x = vue.getInt8(o); if (a.normalized) x = Math.max(-1, x / 127);
        }
        out[i * n + k] = x;
      }
    return { v: out, n };
  };
  const p: number[] = [];
  const c: number[] = [];
  const k: number[] = [];
  const nor: number[] = [];
  const voile: number[] = [];
  let avecNormales = true;
  let groupes = 0;
  const vues: Vue3D[] = [];
  const poser = (m: M4, x: number, y: number, z: number) => [m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!];
  /** Une normale, tournée comme le nœud (sans sa translation), et remise à l'unité. */
  const tournerN = (m: M4, x: number, y: number, z: number) => {
    const r = [m[0]! * x + m[4]! * y + m[8]! * z, m[1]! * x + m[5]! * y + m[9]! * z, m[2]! * x + m[6]! * y + m[10]! * z];
    const l = Math.hypot(r[0]!, r[1]!, r[2]!) || 1;
    return [r[0]! / l, r[1]! / l, r[2]! / l];
  };
  const maillage = (im: number, m: M4, nom = '') => {
    // 6.112 : une voile déployée (« Voile.2… ») ou serrée (« Ferlee.2… ») : son ordre, et un groupe par voile.
    const mv = /^(voile|ferlee)[ ._-]*(\d)/i.exec(nom);
    const codeVoile = mv ? (mv[1]!.toLowerCase() === 'voile' ? 1 : -1) * (++groupes * 4 + Math.min(3, Math.max(1, Number(mv[2])))) : 0;
    for (const pr of json.meshes?.[im]?.primitives ?? []) {
      if ((pr.mode ?? 4) !== 4 || pr.attributes.POSITION === undefined) continue;
      const pos = lire(pr.attributes.POSITION).v;
      const normales = pr.attributes.NORMAL !== undefined ? lire(pr.attributes.NORMAL).v : undefined;
      if (!normales) avecNormales = false;
      const coul = pr.attributes.COLOR_0 !== undefined ? lire(pr.attributes.COLOR_0) : undefined;
      const mat = pr.material !== undefined ? json.materials?.[pr.material] : undefined;
      const base = mat?.pbrMetallicRoughness?.baseColorFactor ?? [0.8, 0.8, 0.8, 1];
      // 6.98 : le verre (transparent) et les lumières (émissives) ; une lumière prend sa couleur d'émission.
      const em = mat?.emissiveFactor ?? [0, 0, 0];
      const lumiere = Math.max(em[0]!, em[1]!, em[2]!) * (mat?.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1) >= 0.25;
      const verre = mat?.alphaMode === 'BLEND' || (base[3] ?? 1) < 0.9;
      const sorte = verre ? 1 : lumiere ? 2 : 0;
      const nbS = pos.length / 3;
      const idx = pr.indices !== undefined ? lire(pr.indices).v : Float32Array.from({ length: nbS }, (_, i) => i);
      for (let t = 0; t + 2 < idx.length; t += 3) {
        const s = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
        if (s.some((i) => i >= nbS)) continue;
        let r = 0, g = 0, b = 0;
        for (const i of s) {
          p.push(...poser(m, pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!));
          if (normales) nor.push(...tournerN(m, normales[i * 3]!, normales[i * 3 + 1]!, normales[i * 3 + 2]!));
          if (coul) {
            r += coul.v[i * coul.n]!;
            g += coul.v[i * coul.n + 1]!;
            b += coul.v[i * coul.n + 2]!;
          }
        }
        // glTF compte ses couleurs en lumière linéaire ; nous, en couleurs d'écran.
        const ecran = (x: number) => Math.pow(Math.min(1, Math.max(0, x)), 1 / 2.2);
        if (sorte === 2 && !coul) c.push(ecran(Math.min(1, em[0]!)), ecran(Math.min(1, em[1]!)), ecran(Math.min(1, em[2]!)));
        else c.push(ecran(coul ? (r / 3) * base[0]! : base[0]!), ecran(coul ? (g / 3) * base[1]! : base[1]!), ecran(coul ? (b / 3) * base[2]! : base[2]!));
        k.push(sorte);
        voile.push(codeVoile);
      }
    }
  };
  const noeud = (i: number, parent: M4, vus = new Set<number>()) => {
    if (vus.has(i)) return;
    vus.add(i);
    const n = json.nodes?.[i];
    if (!n) return;
    const m = mult(parent, trs(n));
    if (n.mesh !== undefined) maillage(n.mesh, m, n.name ?? '');
    // 6.98 : une caméra (ou un objet nommé « Vue… ») : un point de vue ; elle regarde vers son -Z.
    if (n.camera !== undefined || /^vue/i.test(n.name ?? '')) {
      const d = [-m[8]!, -m[9]!, -m[10]!];
      const l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
      vues.push({ nom: n.name ?? `Vue ${vues.length + 1}`, pos: [m[12]!, m[13]!, m[14]!], dir: [d[0]! / l, d[1]! / l, d[2]! / l] });
    }
    for (const e of n.children ?? []) noeud(e, m, vus);
  };
  const scene = json.scenes?.[json.scene ?? 0];
  if (scene?.nodes?.length) for (const i of scene.nodes) noeud(i, IDENTITE);
  else if (json.nodes?.length) json.nodes.forEach((_, i) => noeud(i, IDENTITE));
  else (json.meshes ?? []).forEach((_, i) => maillage(i, IDENTITE));
  return {
    p: new Float32Array(p),
    c: new Float32Array(c),
    ...(k.some((x) => x) ? { k: Uint8Array.from(k) } : {}),
    ...(vues.length ? { vues } : {}),
    ...(avecNormales && nor.length === p.length ? { n: new Float32Array(nor) } : {}),
    ...(voile.some((x) => x) ? { voile: Int16Array.from(voile) } : {}),
  };
}

/** Un .glb : son en-tête, son morceau JSON, son morceau binaire. */
export function lireGlb(octets: Uint8Array, fichiers: Record<string, Uint8Array> = {}): Triangles {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  if (vue.getUint32(0, true) !== 0x46546c67) throw new Error('glb');
  let o = 12;
  let json: Gltf | undefined;
  let bin: Uint8Array | undefined;
  while (o + 8 <= octets.byteLength) {
    const long = vue.getUint32(o, true);
    const sorte = vue.getUint32(o + 4, true);
    const morceau = octets.subarray(o + 8, o + 8 + long);
    if (sorte === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(morceau)) as Gltf;
    else if (sorte === 0x004e4942) bin = morceau;
    o += 8 + long;
  }
  if (!json) throw new Error('glb');
  return lireGltf(json, bin, fichiers);
}

// ------------------------------------------------------------------ OBJ (et son .mtl)

/** Les couleurs (Kd) des matières d'un .mtl. */
export function lireMtl(texte: string): Record<string, [number, number, number]> {
  const m: Record<string, [number, number, number]> = {};
  let nom = '';
  for (const l of texte.split(/\r?\n/)) {
    const [mot, ...r] = l.trim().split(/\s+/);
    if (mot === 'newmtl') nom = r.join(' ');
    else if (mot === 'Kd' && nom) m[nom] = [0, 1, 2].map((k) => Math.pow(Math.min(1, Math.max(0, Number(r[k]) || 0)), 1 / 2.2)) as [number, number, number];
  }
  return m;
}

/** Les triangles d'un .obj : ses sommets (avec leur couleur, s'il y en a), ses faces (en éventail), ses matières. */
export function lireObj(texte: string, mtl: Record<string, [number, number, number]> = {}): Triangles {
  const v: number[][] = [];
  const p: number[] = [];
  const c: number[] = [];
  let mat: [number, number, number] = [0.8, 0.8, 0.8];
  for (const l of texte.split(/\r?\n/)) {
    const [mot, ...r] = l.trim().split(/\s+/);
    if (mot === 'v') v.push(r.map(Number));
    else if (mot === 'usemtl') mat = mtl[r.join(' ')] ?? mat;
    else if (mot === 'f' && r.length >= 3) {
      const ids = r.map((s) => {
        const i = parseInt(s.split('/')[0]!, 10);
        return i < 0 ? v.length + i : i - 1;
      });
      if (ids.some((i) => !v[i])) continue;
      for (let k = 1; k + 1 < ids.length; k++) {
        const tri = [ids[0]!, ids[k]!, ids[k + 1]!];
        let col: number[] = [0, 0, 0];
        for (const i of tri) {
          const s = v[i]!;
          p.push(s[0] ?? 0, s[1] ?? 0, s[2] ?? 0);
          if (s.length >= 6) col = col.map((x, j) => x + s[3 + j]! / 3);
        }
        c.push(...(v[tri[0]!]!.length >= 6 ? col : mat));
      }
    }
  }
  return { p: new Float32Array(p), c: new Float32Array(c) };
}

/** Un fichier (et ceux qui l'accompagnent : .bin, .mtl), selon son extension. */
export function lireFichier3D(nom: string, octets: Uint8Array, autres: Record<string, Uint8Array> = {}): Triangles {
  const ext = nom.toLowerCase().split('.').pop();
  if (ext === 'glb') return lireGlb(octets, autres);
  if (ext === 'gltf') return lireGltf(JSON.parse(new TextDecoder().decode(octets)) as Gltf, undefined, autres);
  if (ext === 'obj') {
    const mtl = Object.entries(autres).find(([k]) => k.toLowerCase().endsWith('.mtl'));
    return lireObj(new TextDecoder().decode(octets), mtl ? lireMtl(new TextDecoder().decode(mtl[1])) : {});
  }
  throw new Error('format');
}

// ------------------------------------------------------------------ réduire, poser, tourner

/**
 * Réduire un maillage à `cible` triangles au plus : on range les sommets dans une grille (ceux d'une même case se
 * fondent en un seul), et l'on resserre la grille jusqu'à tomber juste en dessous. La silhouette reste.
 */
export function reduire(t: Triangles, cible: number): Triangles {
  const n = nbTriangles(t);
  if (n <= cible) return t;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, t.p[i + k]!);
      max[k] = Math.max(max[k]!, t.p[i + k]!);
    }
  const taille = Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!) || 1;
  const essai = (cases: number): Triangles => {
    const s = taille / cases;
    const somme = new Map<string, [number, number, number, number]>();
    const cle = (i: number) => `${Math.floor((t.p[i]! - min[0]!) / s)},${Math.floor((t.p[i + 1]! - min[1]!) / s)},${Math.floor((t.p[i + 2]! - min[2]!) / s)}`;
    for (let i = 0; i < t.p.length; i += 3) {
      const k = cle(i);
      const a = somme.get(k) ?? [0, 0, 0, 0];
      a[0] += t.p[i]!;
      a[1] += t.p[i + 1]!;
      a[2] += t.p[i + 2]!;
      a[3]++;
      somme.set(k, a);
    }
    const p: number[] = [];
    const c: number[] = [];
    const k: number[] = [];
    const vo: number[] = [];
    const vus = new Set<string>();
    for (let tri = 0; tri < n; tri++) {
      const ks = [cle(tri * 9), cle(tri * 9 + 3), cle(tri * 9 + 6)];
      if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
      const id = [...ks].sort().join('|');
      if (vus.has(id)) continue;
      vus.add(id);
      for (const k of ks) {
        const a = somme.get(k)!;
        p.push(a[0] / a[3], a[1] / a[3], a[2] / a[3]);
      }
      c.push(t.c[tri * 3]!, t.c[tri * 3 + 1]!, t.c[tri * 3 + 2]!);
      k.push(t.k?.[tri] ?? 0);
      vo.push(t.voile?.[tri] ?? 0);
    }
    // (Les normales lisses ne survivent pas à cette réduction-là : ses triangles sont neufs.)
    return { p: new Float32Array(p), c: new Float32Array(c), ...(t.k ? { k: Uint8Array.from(k) } : {}), ...(t.voile ? { voile: Int16Array.from(vo) } : {}) };
  };
  let bas = 4;
  let haut = 1024;
  let meilleur = essai(bas);
  while (haut - bas > 1) {
    const m = Math.floor((bas + haut) / 2);
    const r = essai(m);
    if (nbTriangles(r) <= cible) {
      meilleur = r;
      bas = m;
    } else haut = m;
  }
  return meilleur;
}

/** 6.97 : une unité de la Nef, en mètres. */
export const METRES_PAR_UNITE = 1.25;

/** 6.97 : le plus long côté d'un modèle (dans ses unités : des mètres pour un glTF venu de Blender). */
export function plusLongCote(t: Triangles): number {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, t.p[i + k]!);
      max[k] = Math.max(max[k]!, t.p[i + k]!);
    }
  return Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!, 0);
}

/** Centrer, et mettre à la taille d'un véhicule (le plus long côté fait LONGUEUR_MODELE). */
export function poser(t: Triangles, longueur = LONGUEUR_MODELE): Triangles {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, t.p[i + k]!);
      max[k] = Math.max(max[k]!, t.p[i + k]!);
    }
  const k = longueur / (Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!) || 1);
  const ctr = [0, 1, 2].map((i) => (min[i]! + max[i]!) / 2);
  const p = new Float32Array(t.p.length);
  for (let i = 0; i < t.p.length; i++) p[i] = (t.p[i]! - ctr[i % 3]!) * k;
  return { ...t, p };
}

/** Tourner d'un quart de tour : autour de l'axe vertical (la proue change de côté), ou pour redresser (Z en haut). */
export function tourner(t: Triangles, axe: 'vertical' | 'redresser'): Triangles {
  const quart = (v: Float32Array) => {
    const o = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) {
      const [x, y, z] = [v[i]!, v[i + 1]!, v[i + 2]!];
      if (axe === 'vertical') o.set([z, y, -x], i);
      else o.set([x, z, -y], i);
    }
    return o;
  };
  return { ...t, p: quart(t.p), ...(t.n ? { n: quart(t.n) } : {}) };
}

/** Le modèle tel que la fiche le garde (arrondi au centième, couleurs en entiers). */
export function compacter(nom: string, t: Triangles): Modele3D {
  const e: number[] = [];
  t.k?.forEach((x, i) => x === 2 && e.push(i));
  const vo: number[] = [];
  t.voile?.forEach((x, i) => x && vo.push(i, x));
  return {
    nom,
    p: Array.from(t.p, (x) => Math.round(x * 100) / 100),
    c: Array.from(t.c, (x) => Math.round(Math.min(1, Math.max(0, x)) * 255)),
    ...(e.length ? { e } : {}),
    ...(t.n ? { n: Array.from(t.n, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)) } : {}),
    ...(vo.length ? { vo } : {}),
  };
}
export function deplier(m: Modele3D): Triangles {
  const t: Triangles = { p: Float32Array.from(m.p), c: Float32Array.from(m.c, (x) => x / 255) };
  if (m.e?.length) {
    const k = new Uint8Array(m.c.length / 3);
    for (const i of m.e) k[i] = 2;
    t.k = k;
  }
  if (m.n?.length === m.p.length) t.n = Float32Array.from(m.n, (x) => x / 127);
  if (m.vo?.length) {
    const v = new Int16Array(m.c.length / 3);
    for (let i = 0; i + 1 < m.vo.length; i += 2) v[m.vo[i]!] = m.vo[i + 1]!;
    t.voile = v;
  }
  return t;
}

// ------------------------------------------------------------------ au format de la Nef, et en .glb

/** Au format de la Nef (position, normale, couleur, lueur, rotation) : une normale par triangle (6.112 : ou par
 * sommet, si le modèle en a). */
export function versNef(t: Triangles): Float32Array {
  const n = nbTriangles(t);
  const o = new Float32Array(n * 33);
  for (let i = 0; i < n; i++) {
    const a = [t.p[i * 9]!, t.p[i * 9 + 1]!, t.p[i * 9 + 2]!];
    const b = [t.p[i * 9 + 3]!, t.p[i * 9 + 4]!, t.p[i * 9 + 5]!];
    const c = [t.p[i * 9 + 6]!, t.p[i * 9 + 7]!, t.p[i * 9 + 8]!];
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const nr = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const l = Math.hypot(...nr) || 1;
    for (let k = 0; k < 3; k++) {
      const s = [a, b, c][k]!;
      // 6.112 : la normale du sommet, si le fichier la donne (un ombrage lisse) ; sinon celle du triangle.
      const j = i * 9 + k * 3;
      // (Du même côté que le triangle : les moteurs retournent la normale des faces vues de dos.)
      const sens = t.n && t.n[j]! * nr[0]! + t.n[j + 1]! * nr[1]! + t.n[j + 2]! * nr[2]! < 0 ? -1 : 1;
      const ns = t.n ? [t.n[j]! * sens, t.n[j + 1]! * sens, t.n[j + 2]! * sens] : [nr[0]! / l, nr[1]! / l, nr[2]! / l];
      // 6.100 : un triangle émissif luit (la lueur de la Nef).
      o.set([s[0]!, s[1]!, s[2]!, ns[0]!, ns[1]!, ns[2]!, t.c[i * 3]!, t.c[i * 3 + 1]!, t.c[i * 3 + 2]!, t.k?.[i] === 2 ? 1 : 0, 0], (i * 3 + k) * 11);
    }
  }
  return o;
}

/** D'une maille quelconque (tant de flottants par sommet, la couleur à tel rang) : des triangles. */
export function depuisMaille(f: Float32Array, pas: number, rangCouleur: number): Triangles {
  const n = Math.floor(f.length / pas / 3);
  const p = new Float32Array(n * 9);
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) p.set([f[(i * 3 + k) * pas]!, f[(i * 3 + k) * pas + 1]!, f[(i * 3 + k) * pas + 2]!], i * 9 + k * 3);
    c.set([f[i * 3 * pas + rangCouleur]!, f[i * 3 * pas + rangCouleur + 1]!, f[i * 3 * pas + rangCouleur + 2]!], i * 3);
  }
  return { p, c };
}

/**
 * Un .glb (glTF 2.0) : un maillage, ses positions (en mètres : `echelle` mètres par unité), ses normales, ses
 * couleurs de sommets (COLOR_0, que Blender relie à la matière). Y en haut, la proue vers +Z (comme glTF).
 */
export function versGlb(t: Triangles, echelle = 1.25, nom = 'Questaria'): Uint8Array {
  const n = nbTriangles(t);
  const nbS = n * 3;
  const pos = new Float32Array(nbS * 3);
  const nor = new Float32Array(nbS * 3);
  const col = new Float32Array(nbS * 3);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const a = [0, 1, 2].map((k) => t.p[i * 9 + k]! * echelle);
    const b = [3, 4, 5].map((k) => t.p[i * 9 + k]! * echelle);
    const c = [6, 7, 8].map((k) => t.p[i * 9 + k]! * echelle);
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const nr = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    // Un triangle aplati (sans aire) prend une normale vers le haut : elle doit rester unitaire.
    const l = Math.hypot(...nr);
    if (!l) nr.splice(0, 3, 0, 1, 0);
    const ln = l || 1;
    [a, b, c].forEach((s, k) => {
      const j = (i * 3 + k) * 3;
      pos.set(s, j);
      nor.set([nr[0]! / ln, nr[1]! / ln, nr[2]! / ln], j);
      col.set([t.c[i * 3]!, t.c[i * 3 + 1]!, t.c[i * 3 + 2]!].map((x) => Math.pow(Math.min(1, Math.max(0, x)), 2.2)), j);
      for (let q = 0; q < 3; q++) {
        min[q] = Math.min(min[q]!, s[q]!);
        max[q] = Math.max(max[q]!, s[q]!);
      }
    });
  }
  const long = nbS * 12;
  const json = {
    asset: { version: '2.0', generator: 'Questaria' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: nom }],
    meshes: [{ name: nom, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0, mode: 4 }] }],
    materials: [{ name: nom, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.2, roughnessFactor: 0.7 }, doubleSided: true }],
    buffers: [{ byteLength: long * 3 }],
    bufferViews: [0, 1, 2].map((k) => ({ buffer: 0, byteOffset: long * k, byteLength: long, target: 34962 })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: nbS, type: 'VEC3', min: nbS ? min : [0, 0, 0], max: nbS ? max : [0, 0, 0] },
      { bufferView: 1, componentType: 5126, count: nbS, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: nbS, type: 'VEC3' },
    ],
  };
  let texte = new TextEncoder().encode(JSON.stringify(json));
  const bourre = (4 - (texte.length % 4)) % 4;
  if (bourre) {
    const t2 = new Uint8Array(texte.length + bourre);
    t2.set(texte);
    t2.fill(0x20, texte.length);
    texte = t2;
  }
  const total = 12 + 8 + texte.length + 8 + long * 3;
  const o = new Uint8Array(total);
  const d = new DataView(o.buffer);
  d.setUint32(0, 0x46546c67, true);
  d.setUint32(4, 2, true);
  d.setUint32(8, total, true);
  d.setUint32(12, texte.length, true);
  d.setUint32(16, 0x4e4f534a, true);
  o.set(texte, 20);
  const b0 = 20 + texte.length;
  d.setUint32(b0, long * 3, true);
  d.setUint32(b0 + 4, 0x004e4942, true);
  o.set(new Uint8Array(pos.buffer), b0 + 8);
  o.set(new Uint8Array(nor.buffer), b0 + 8 + long);
  o.set(new Uint8Array(col.buffer), b0 + 8 + long * 2);
  return o;
}

// ------------------------------------------------------------------ 6.98 : les intérieurs importés

/** Au-delà, un intérieur est refusé (on ne le réduit pas : il perdrait ses vitres et ses lumières). */
export const TRIANGLES_INTERIEUR_MAX = 60000;

/** L'intérieur tel que la fiche le garde (en mètres, arrondi au millimètre). */
export function compacterInterieur(nom: string, t: Triangles): Interieur3D {
  return {
    nom,
    p: Array.from(t.p, (x) => Math.round(x * 1000) / 1000),
    c: Array.from(t.c, (x) => Math.round(Math.min(1, Math.max(0, x)) * 255)),
    k: t.k ? Array.from(t.k) : new Array<number>(nbTriangles(t)).fill(0),
    vues: t.vues ?? [],
  };
}

/** Les points de vue d'un intérieur ; sans caméra dans le fichier, un seul : au milieu, à hauteur d'yeux, vers la proue. */
export function vuesInterieur(i: Interieur3D): Vue3D[] {
  if (i.vues.length) return i.vues;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let j = 0; j < i.p.length; j += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, i.p[j + k]!);
      max[k] = Math.max(max[k]!, i.p[j + k]!);
    }
  return [{ nom: '', pos: [(min[0]! + max[0]!) / 2, Math.min(max[1]!, min[1]! + 1.65), (min[2]! + max[2]!) / 2], dir: [0, 0, 1] }];
}

/** 6.100 : les réacteurs d'un modèle : ses triangles émissifs, groupés en foyers, leur couleur. 6.104 : les foyers sont
 * les taches lumineuses séparées (vues de l'arrière), une par tuyère ; une seule rampe large se partage en cinq. */
export function foyersEmissifs(t: Triangles): { centres: [number, number, number][]; taille: number; couleur: [number, number, number] } | undefined {
  if (!t.k) return undefined;
  const pts: { x: number; y: number; z: number }[] = [];
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < t.k.length; i++) {
    if (t.k[i] !== 2) continue;
    const o = i * 9;
    pts.push({ x: (t.p[o]! + t.p[o + 3]! + t.p[o + 6]!) / 3, y: (t.p[o + 1]! + t.p[o + 4]! + t.p[o + 7]!) / 3, z: (t.p[o + 2]! + t.p[o + 5]! + t.p[o + 8]!) / 3 });
    r += t.c[i * 3]!;
    g += t.c[i * 3 + 1]!;
    b += t.c[i * 3 + 2]!;
  }
  if (!pts.length) return undefined;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  // Une grille vue de l'arrière (x, y) ; les cases allumées voisines forment une tache.
  const pas = Math.max(0.4, Math.max(x1 - x0, y1 - y0) / 14);
  const cle = (p: { x: number; y: number }) => `${Math.floor((p.x - x0) / pas)},${Math.floor((p.y - y0) / pas)}`;
  const cases = new Map<string, number[]>();
  pts.forEach((p, i) => {
    const k = cle(p);
    const l = cases.get(k);
    if (l) l.push(i);
    else cases.set(k, [i]);
  });
  const vus = new Set<string>();
  let taches: (typeof pts)[] = [];
  for (const k of cases.keys()) {
    if (vus.has(k)) continue;
    const tache: typeof pts = [];
    const pile = [k];
    vus.add(k);
    while (pile.length) {
      const c = pile.pop()!;
      for (const i of cases.get(c)!) tache.push(pts[i]!);
      const [cx, cy] = c.split(',').map(Number) as [number, number];
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const v = `${cx + dx},${cy + dy}`;
          if (cases.has(v) && !vus.has(v)) {
            vus.add(v);
            pile.push(v);
          }
        }
    }
    taches.push(tache);
  }
  // Une seule rampe large (comme le Faucon) : cinq foyers le long d'elle.
  if (taches.length === 1 && x1 - x0 > 6) {
    const larg = x1 - x0;
    taches = Array.from({ length: 5 }, (_, k) => pts.filter((p) => p.x >= x0 + (larg * k) / 5 && p.x <= x0 + (larg * (k + 1)) / 5)).filter((x) => x.length);
  }
  // Au plus douze : les plus grandes ; rangées de gauche à droite.
  taches = taches.sort((a, c) => c.length - a.length).slice(0, 12);
  const centres = taches
    .map((gr) => {
      const n = gr.length;
      let ax = 0, bx = Infinity, cx = -Infinity, ay = 0, by = Infinity, cy = -Infinity;
      for (const p of gr) {
        ax += p.x;
        ay += p.y;
        bx = Math.min(bx, p.x);
        cx = Math.max(cx, p.x);
        by = Math.min(by, p.y);
        cy = Math.max(cy, p.y);
      }
      return { c: [ax / n, ay / n, Math.min(...gr.map((p) => p.z)) - 0.2] as [number, number, number], d: Math.max(cx - bx, cy - by) };
    })
    .sort((a, c) => a.c[0] - c.c[0]);
  const dMoy = centres.reduce((s2, c) => s2 + c.d, 0) / centres.length;
  const n = pts.length;
  return { centres: centres.map((c) => c.c), taille: Math.max(1.5, Math.min(8, taches.length === 5 && cases.size > 5 ? (x1 - x0) / 5 * 0.9 : dMoy * 0.9 + pas)), couleur: [r / n, g / n, b / n] };
}

/** 6.112 : un navire au mouillage : sans ses voiles déployées (ses voiles serrées restent sur leurs vergues). */
export function auMouillage(t: Triangles): Triangles {
  if (!t.voile?.some((x) => x > 0)) return t;
  const garde: number[] = [];
  t.voile.forEach((x, i) => x <= 0 && garde.push(i));
  const pris = <T extends Float32Array | Uint8Array | Int16Array>(a: T, pas: number, F: new (n: number) => T): T => {
    const o = new F(garde.length * pas);
    garde.forEach((i, j) => o.set(a.subarray(i * pas, i * pas + pas), j * pas));
    return o;
  };
  return {
    p: pris(t.p, 9, Float32Array),
    c: pris(t.c, 3, Float32Array),
    ...(t.k ? { k: pris(t.k, 1, Uint8Array) } : {}),
    ...(t.n ? { n: pris(t.n, 9, Float32Array) } : {}),
    voile: pris(t.voile, 1, Int16Array),
  };
}
