// 6.101 : le véhicule du voyage, peint de profil pour le bandeau : son modèle 3D, vu de trois quarts, éclairé,
// peint une fois dans une toile (du plus lointain au plus proche), puis posé dans le paysage comme la Compagnie.
import { nbTriangles, type Triangles } from '../domaine/modele3d';
import type { FamilleVehicule, Vehicule } from '../domaine/vehicules';
import { lireVehicule } from '../domaine/vehicules';
import type { BaseQuete } from '../donnees/base';
import { trianglesDuVehicule } from './modeles3d';

export interface Silhouette {
  toile: HTMLCanvasElement;
  /** Largeur sur hauteur de l'image. */
  ratio: number;
  famille: FamilleVehicule;
}

/** La vue : la proue vers la droite, un peu de trois quarts (on voit le flanc et un peu le dessus). */
const LACET = 0.42;
const TANGAGE = 0.22;

/** Les sommets du modèle, vus de profil : x vers la droite (la proue), y vers le haut, z la profondeur (loin = grand). */
export function projeterProfil(t: Triangles): Float32Array {
  const cl = Math.cos(LACET);
  const sl = Math.sin(LACET);
  const ct = Math.cos(TANGAGE);
  const st = Math.sin(TANGAGE);
  const o = new Float32Array(t.p.length);
  for (let i = 0; i < t.p.length; i += 3) {
    const [x, y, z] = [t.p[i]!, t.p[i + 1]!, t.p[i + 2]!];
    // Regardé depuis -X : la proue (+Z) va à droite, la profondeur suit +X. Puis un lacet, et un tangage.
    const sx = z * cl + x * sl;
    const px = x * cl - z * sl;
    o[i] = sx;
    o[i + 1] = y * ct - px * st;
    o[i + 2] = px * ct + y * st;
  }
  return o;
}

/** Peindre le modèle dans une toile de hauteur h (pixels réels), la largeur suivant ses proportions (au plus 3 h). */
export function peindreSilhouette(t: Triangles, h: number): { toile: HTMLCanvasElement; ratio: number } | undefined {
  const n = nbTriangles(t);
  if (!n) return undefined;
  const q = projeterProfil(t);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < q.length; i += 3) {
    x0 = Math.min(x0, q[i]!);
    x1 = Math.max(x1, q[i]!);
    y0 = Math.min(y0, q[i + 1]!);
    y1 = Math.max(y1, q[i + 1]!);
  }
  const lw = x1 - x0 || 1;
  const lh = y1 - y0 || 1;
  const ratio = Math.min(3, lw / lh);
  const H = Math.max(8, Math.round(h));
  const W = Math.max(8, Math.round(H * ratio));
  const k = Math.min((W - 4) / lw, (H - 4) / lh);
  const ox = (W - lw * k) / 2;
  const oy = (H - lh * k) / 2;
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const ctx = toile.getContext('2d');
  if (!ctx) return undefined;
  // Du plus lointain au plus proche.
  const ordre = Array.from({ length: n }, (_, i) => i);
  const prof = new Float32Array(n);
  for (let i = 0; i < n; i++) prof[i] = q[i * 9 + 2]! + q[i * 9 + 5]! + q[i * 9 + 8]!;
  ordre.sort((a, b) => prof[b]! - prof[a]!);
  // La lumière : d'en haut, de l'avant, et du côté où l'on regarde.
  const L = [0.35, 0.75, -0.56];
  for (const i of ordre) {
    const b = i * 9;
    const ax = q[b]!, ay = q[b + 1]!, az = q[b + 2]!;
    const bx = q[b + 3]!, by = q[b + 4]!, bz = q[b + 5]!;
    const cx = q[b + 6]!, cy = q[b + 7]!, cz = q[b + 8]!;
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const emis = t.k?.[i] === 2;
    const e = emis ? 1.15 : 0.38 + 0.72 * Math.abs(nx * L[0]! + ny * L[1]! + nz * L[2]!);
    const r = Math.min(255, Math.round(t.c[i * 3]! * 255 * e));
    const g = Math.min(255, Math.round(t.c[i * 3 + 1]! * 255 * e));
    const bl = Math.min(255, Math.round(t.c[i * 3 + 2]! * 255 * e));
    const coul = `rgb(${r},${g},${bl})`;
    ctx.fillStyle = coul;
    ctx.strokeStyle = coul;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(ox + (ax - x0) * k, H - oy - (ay - y0) * k);
    ctx.lineTo(ox + (bx - x0) * k, H - oy - (by - y0) * k);
    ctx.lineTo(ox + (cx - x0) * k, H - oy - (cy - y0) * k);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  return { toile, ratio: W / H };
}

const cache = new Map<string, Promise<Silhouette | undefined>>();

/** La silhouette d'un véhicule du Garage (ou intégré), peinte une fois et gardée. */
export function silhouetteDe(db: BaseQuete, id: string, h = 220): Promise<Silhouette | undefined> {
  const cle = `${id}|${h}`;
  let p = cache.get(cle);
  if (!p) {
    p = lireVehicule(db, id).then((v: Vehicule | undefined) => {
      if (!v) return undefined;
      const t = trianglesDuVehicule(v);
      if (!t) return undefined;
      const s = peindreSilhouette(t, h);
      return s ? { ...s, famille: v.famille } : undefined;
    });
    cache.set(cle, p);
  }
  return p;
}

/** Oublier une silhouette (le modèle du véhicule a changé). */
export const oublierSilhouette = (id: string) => {
  for (const k of [...cache.keys()]) if (k.startsWith(`${id}|`)) cache.delete(k);
};
