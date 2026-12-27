// 6.105 : le moteur du duel spatial. Au fond, un ciel d'étoiles, une nébuleuse et une planète lointaine, qui
// donnent un repère quand tout tourne ; devant, les deux chasseurs (les vaisseaux 3D à soi, ou deux chasseurs
// d'origine), les traits des lasers, les éclats des coups. Tout est en mètres.
import { droiteDe, type Repere, type V3 } from '../domaine/duel';
import { nefVersAerien } from './aerien';
import { vaisseauPerso } from './vaisseauxPerso';

type M4 = Float32Array;

const cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
function mult(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i]! * b[j * 4]! + a[4 + i]! * b[j * 4 + 1]! + a[8 + i]! * b[j * 4 + 2]! + a[12 + i]! * b[j * 4 + 3]!;
  return o;
}
function perspective(fov: number, asp: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}

/** La caméra : son œil, ce qu'elle regarde, son haut, son angle de vue vertical (radians). */
export interface CameraDuel {
  oeil: V3;
  vise: V3;
  haut: V3;
  champ: number;
}

export interface Trait {
  a: V3;
  b: V3;
  couleur: V3;
  largeur: number;
}

export interface Eclat {
  pos: V3;
  taille: number;
  couleur: V3;
}

export interface SceneDuel {
  camera: CameraDuel;
  vaisseaux: { repere: Repere; style: string }[];
  traits: Trait[];
  eclats: Eclat[];
}

export interface MoteurDuel {
  /** Dessine ; rend les positions à l'écran (0 à 1) des points demandés, s'ils sont devant la caméra. */
  dessiner(s: SceneDuel, L: number, H: number, reperes?: V3[]): ([number, number] | undefined)[];
  detruire(): void;
}

// ------------------------------------------------------------------ deux chasseurs d'origine

/** Un petit atelier de facettes, au format aérien (x vers l'avant, y en haut, z à droite ; 10 nombres par sommet). */
class Atelier {
  s: number[] = [];
  tri(a: V3, b: V3, c: V3, col: V3, lueur = 0) {
    let n = norm(cr(sub(b, a), sub(c, a)));
    if (!Number.isFinite(n[0])) n = [0, 1, 0];
    for (const p of [a, b, c]) this.s.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], lueur);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3, lueur = 0) {
    this.tri(a, b, c, col, lueur);
    this.tri(a, c, d, col, lueur);
  }
  /** Une boîte de centre c et de demi-tailles h. */
  boite(c: V3, h: V3, col: V3, lueur = 0) {
    const [x, y, z] = c;
    const [a, b, e] = h;
    const P = (i: number, j: number, k: number): V3 => [x + i * a, y + j * b, z + k * e];
    this.quad(P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), col, lueur);
    this.quad(P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), P(-1, -1, -1), col, lueur);
    this.quad(P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), col, lueur);
    this.quad(P(-1, -1, 1), P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), col, lueur);
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), col, lueur);
    this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), col, lueur);
  }
  /** Un fuseau le long de x, de rayon r(x), à n pans. */
  fuseau(x0: number, x1: number, r: (t: number) => number, col: V3, n = 8, pas = 6, cy = 0, cz = 0) {
    for (let i = 0; i < pas; i++) {
      const t0 = i / pas;
      const t1 = (i + 1) / pas;
      const xa = x0 + (x1 - x0) * t0;
      const xb = x0 + (x1 - x0) * t1;
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2;
        const a1 = ((k + 1) / n) * Math.PI * 2;
        const p = (x: number, rr: number, a: number): V3 => [x, cy + Math.cos(a) * rr, cz + Math.sin(a) * rr];
        this.quad(p(xa, r(t0), a0), p(xb, r(t1), a0), p(xb, r(t1), a1), p(xa, r(t0), a1), col);
      }
    }
  }
  fin(): Float32Array {
    return new Float32Array(this.s);
  }
}

/** La Flèche : une aile delta d'acier clair, la verrière ambrée, deux réacteurs bleus. Environ 11 m. */
export function construireFleche(): Float32Array {
  const A = new Atelier();
  const coque: V3 = [0.72, 0.74, 0.78];
  const sombre: V3 = [0.3, 0.32, 0.36];
  const filet: V3 = [0.75, 0.2, 0.12];
  A.fuseau(-4.5, 5.5, (t) => 0.25 + Math.sin(Math.min(1, (1 - t) * 1.4) * Math.PI * 0.5) * 0.85, coque, 8, 8);
  // L'aile delta, dessus et dessous.
  const ailes = (s: number) => {
    const nez: V3 = [2.5, 0, 0.6 * s];
    const bout: V3 = [-3.8, -0.1, 5.2 * s];
    const queue: V3 = [-4.2, 0, 0.7 * s];
    if (s > 0) {
      A.tri(nez, bout, queue, coque);
      A.tri(nez, queue, bout, sombre);
    } else {
      A.tri(nez, queue, bout, coque);
      A.tri(nez, bout, queue, sombre);
    }
    A.boite([-3.2, -0.05, 4.4 * s], [0.9, 0.08, 0.25], filet);
    A.boite([-1.2, 0, 5.0 * s], [1.6, 0.12, 0.12], sombre);
  };
  ailes(1);
  ailes(-1);
  // La verrière, la dérive, les réacteurs.
  A.fuseau(0.6, 3.2, (t) => Math.sin(t * Math.PI) * 0.55, [0.95, 0.65, 0.2], 6, 4, 0.7, 0);
  A.tri([-1.5, 0.6, 0], [-4.3, 2.4, 0], [-4.3, 0.6, 0], coque);
  A.tri([-1.5, 0.6, 0], [-4.3, 0.6, 0], [-4.3, 2.4, 0], coque);
  for (const s of [1, -1]) {
    A.fuseau(-4.8, -2.0, () => 0.55, sombre, 8, 2, -0.1, 1.1 * s);
    A.boite([-4.85, -0.1, 1.1 * s], [0.05, 0.42, 0.42], [0.35, 0.6, 1], 1);
  }
  return A.fin();
}

/** La Guêpe : une nacelle ronde et sombre, deux ailes en flèche vers l'avant, un dard, des feux rouges. Environ 8 m. */
export function construireGuepe(): Float32Array {
  const A = new Atelier();
  const coque: V3 = [0.36, 0.38, 0.42];
  const clair: V3 = [0.68, 0.69, 0.72];
  const jaune: V3 = [0.92, 0.72, 0.15];
  A.fuseau(-2.2, 2.2, (t) => Math.sin(Math.max(0.12, t) * Math.PI) * 1.25, coque, 10, 8);
  A.fuseau(1.5, 2.3, (t) => (1 - t) * 0.75 + 0.15, [0.55, 0.18, 0.12], 8, 2);
  A.fuseau(-5.2, -2.0, (t) => 0.12 + t * 0.35, clair, 6, 3);
  for (const s of [1, -1]) {
    const racine: V3 = [-0.6, 0, 1.0 * s];
    const avant: V3 = [2.6, 0.4, 4.0 * s];
    const arriere: V3 = [0.6, 0.2, 4.2 * s];
    const fond: V3 = [-1.4, 0, 1.0 * s];
    if (s > 0) {
      A.quad(racine, avant, arriere, fond, clair);
      A.quad(racine, fond, arriere, avant, coque);
    } else {
      A.quad(racine, fond, arriere, avant, clair);
      A.quad(racine, avant, arriere, fond, coque);
    }
    A.boite([1.6, 0.3, 4.1 * s], [1.0, 0.1, 0.12], jaune);
    A.boite([2.6, 0.4, 4.0 * s], [0.12, 0.12, 0.12], [1, 0.2, 0.1], 1);
  }
  A.boite([-2.3, 0, 0], [0.05, 0.5, 0.5], [1, 0.35, 0.2], 1);
  return A.fin();
}

/** Les styles d'origine et leur longueur (m). */
export const CHASSEURS_ORIGINE = ['fleche', 'guepe'] as const;
export function longueurStyle(style: string): number {
  if (style.startsWith('perso:')) return vaisseauPerso(style.slice(6))?.longueur ?? 11;
  return style === 'guepe' ? 8 : 11;
}

// ------------------------------------------------------------------ les shaders

const VS_FOND = `
attribute vec2 aPos; varying vec2 vNdc;
void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;

const FS_FOND = `
precision highp float;
varying vec2 vNdc;
uniform vec3 uAvant; uniform vec3 uDroite; uniform vec3 uHaut; uniform float uTanX; uniform float uTanY;
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float bruit(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float etoiles(vec3 d, float echelle, float seuil) {
  vec3 p = d * echelle; vec3 i = floor(p); vec3 f = fract(p) - 0.5;
  float r = h3(i);
  if (r < seuil) return 0.0;
  vec3 o = vec3(h3(i + 7.1), h3(i + 3.3), h3(i + 9.7)) - 0.5;
  return smoothstep(0.09, 0.0, length(f - o * 0.7)) * (r - seuil) / (1.0 - seuil);
}
void main() {
  vec3 d = normalize(uAvant + uDroite * vNdc.x * uTanX + uHaut * vNdc.y * uTanY);
  vec3 c = vec3(0.004, 0.005, 0.014);
  // Une nébuleuse pourpre et bleue, en écharpe.
  float b = dot(d, normalize(vec3(0.3, 0.8, 0.5)));
  float n = bruit(d * 3.0) * 0.55 + bruit(d * 8.0) * 0.3 + bruit(d * 20.0) * 0.15;
  c += mix(vec3(0.16, 0.05, 0.22), vec3(0.04, 0.1, 0.24), n) * exp(-b * b * 9.0) * n * 0.9;
  c += (etoiles(d, 210.0, 0.93) * 0.8 + etoiles(d, 90.0, 0.968) * 1.2 + etoiles(d, 380.0, 0.9) * 0.4) * mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.88, 0.72), h3(floor(d * 210.0)));
  // Le soleil, au loin.
  vec3 sol = normalize(vec3(0.8, 0.5, -0.3));
  float a = max(dot(d, sol), 0.0);
  c += vec3(1.0, 0.92, 0.78) * (smoothstep(0.9993, 0.9996, a) * 2.5 + pow(a, 400.0) * 0.8 + pow(a, 12.0) * 0.06);
  // Une planète géante, bleue et nuageuse, éclairée de côté.
  vec3 pc = normalize(vec3(0.55, -0.45, 0.7));
  float ang = acos(clamp(dot(d, pc), -1.0, 1.0));
  float R = 0.32;
  if (ang < R + 0.01) {
    vec3 q = normalize(d - pc * dot(d, pc));
    float u = min(ang / R, 1.0);
    vec3 nrm = normalize(-pc * sqrt(max(0.0, 1.0 - u * u)) + q * u);
    float l = max(dot(nrm, sol), 0.0);
    float bandes = bruit(vec3(dot(nrm, vec3(0.2, 1.0, 0.1)) * 14.0, 0.0, 0.0)) * 0.6 + bruit(nrm * 9.0) * 0.4;
    vec3 pl = mix(vec3(0.1, 0.26, 0.5), vec3(0.62, 0.76, 0.92), bandes);
    c = mix(c, pl * (0.03 + l * 1.05), smoothstep(R, R - 0.003, ang));
    c += vec3(0.25, 0.5, 1.0) * smoothstep(R - 0.025, R, ang) * smoothstep(R + 0.01, R, ang) * (0.08 + l * 0.8);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const VS_MAILLE = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aCol;
uniform mat4 uVP; uniform mat4 uModel;
varying vec3 vNor; varying vec4 vCol;
void main() { vNor = mat3(uModel) * aNor; vCol = aCol; gl_Position = uVP * uModel * vec4(aPos, 1.0); }`;

const FS_MAILLE = `
precision highp float;
varying vec3 vNor; varying vec4 vCol;
void main() {
  vec3 n = normalize(gl_FrontFacing ? vNor : -vNor);
  vec3 sol = normalize(vec3(0.8, 0.5, -0.3));
  float l = max(dot(n, sol), 0.0);
  float rebond = max(dot(n, normalize(vec3(0.55, -0.45, 0.7))), 0.0) * 0.35;
  float contre = max(dot(n, -sol), 0.0) * 0.22;
  vec3 c = vCol.rgb * (0.36 + l * 1.05 + contre + rebond * vec3(0.5, 0.7, 1.0)) + vCol.rgb * vCol.a * 0.9;
  gl_FragColor = vec4(c, 1.0);
}`;

const VS_LUEUR = `
attribute vec3 aPos; attribute vec4 aCol;
uniform mat4 uVP; varying vec4 vCol; varying vec2 vUv;
attribute vec2 aUv;
void main() { vCol = aCol; vUv = aUv; gl_Position = uVP * vec4(aPos, 1.0); }`;

const FS_LUEUR = `
precision mediump float;
varying vec4 vCol; varying vec2 vUv;
void main() {
  float k = 1.0 - min(1.0, length(vUv));
  gl_FragColor = vec4(vCol.rgb * (k * k * 1.6 + pow(k, 6.0) * 2.0), 1.0);
}`;

export function armerDuel(toile: HTMLCanvasElement): MoteurDuel | undefined {
  const gl = toile.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) return undefined;
  const prog = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => (u.has(n) ? u.get(n)! : (u.set(n, gl.getUniformLocation(p, n)), u.get(n)!)), a: (n: string) => gl.getAttribLocation(p, n) };
  };
  const fond = prog(VS_FOND, FS_FOND);
  const maille = prog(VS_MAILLE, FS_MAILLE);
  const lueur = prog(VS_LUEUR, FS_LUEUR);
  const quad = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const dyn = gl.createBuffer()!;
  const tampons = new Map<string, { b: WebGLBuffer; n: number }>();
  const tampon = (style: string) => {
    let t = tampons.get(style);
    if (!t) {
      const perso = style.startsWith('perso:') ? vaisseauPerso(style.slice(6)) : undefined;
      const f = perso ? nefVersAerien(perso.faces, 1.25) : style === 'guepe' ? construireGuepe() : construireFleche();
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
      t = { b, n: f.length / 10 };
      tampons.set(style, t);
    }
    return t;
  };
  const lier = (p: ReturnType<typeof prog>, attrs: [string, number, number][], stride: number) => {
    for (const [n, k, o] of attrs) {
      const a = p.a(n);
      if (a < 0) continue;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, k, gl.FLOAT, false, stride, o);
    }
  };
  const delier = () => {
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i);
  };

  return {
    dessiner(s, L, H, reperes = []) {
      if (toile.width !== L || toile.height !== H) {
        toile.width = L;
        toile.height = H;
      }
      gl.viewport(0, 0, L, H);
      const asp = L / H;
      const c = s.camera;
      const avant = norm(sub(c.vise, c.oeil));
      const droite = norm(cr(avant, c.haut));
      const haut = cr(droite, avant);
      // La vue, centrée sur l'œil (les vaisseaux sont proches : pas de souci de précision).
      const vue = new Float32Array([droite[0], haut[0], -avant[0], 0, droite[1], haut[1], -avant[1], 0, droite[2], haut[2], -avant[2], 0, -dot(droite, c.oeil), -dot(haut, c.oeil), dot(avant, c.oeil), 1]);
      const vp = mult(perspective(c.champ, asp, 0.25, 6000), vue);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(fond.p);
      delier();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      lier(fond, [['aPos', 2, 0]], 8);
      const tanY = Math.tan(c.champ / 2);
      gl.uniform3fv(fond.u('uAvant'), avant);
      gl.uniform3fv(fond.u('uDroite'), droite);
      gl.uniform3fv(fond.u('uHaut'), haut);
      gl.uniform1f(fond.u('uTanX'), tanY * asp);
      gl.uniform1f(fond.u('uTanY'), tanY);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(maille.p);
      gl.uniformMatrix4fv(maille.u('uVP'), false, vp);
      for (const v of s.vaisseaux) {
        const r = v.repere;
        const d = droiteDe(r);
        const model = new Float32Array([r.av[0], r.av[1], r.av[2], 0, r.haut[0], r.haut[1], r.haut[2], 0, d[0], d[1], d[2], 0, r.pos[0], r.pos[1], r.pos[2], 1]);
        gl.uniformMatrix4fv(maille.u('uModel'), false, model);
        const t = tampon(v.style);
        delier();
        gl.bindBuffer(gl.ARRAY_BUFFER, t.b);
        lier(
          maille,
          [
            ['aPos', 3, 0],
            ['aNor', 3, 12],
            ['aCol', 4, 24],
          ],
          40,
        );
        gl.drawArrays(gl.TRIANGLES, 0, t.n);
      }

      // Les lasers et les éclats, en lumière qui s'ajoute.
      if (s.traits.length || s.eclats.length) {
        const sommets: number[] = [];
        const pousser = (p: V3, col: V3, u: number, w: number) => sommets.push(p[0], p[1], p[2], col[0], col[1], col[2], 1, u, w);
        for (const t of s.traits) {
          const dir = norm(sub(t.b, t.a));
          const milieu: V3 = [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2, (t.a[2] + t.b[2]) / 2];
          const cote = norm(cr(dir, norm(sub(milieu, c.oeil))));
          const w = t.largeur;
          const A: V3 = [t.a[0] + cote[0] * w, t.a[1] + cote[1] * w, t.a[2] + cote[2] * w];
          const B: V3 = [t.a[0] - cote[0] * w, t.a[1] - cote[1] * w, t.a[2] - cote[2] * w];
          const C: V3 = [t.b[0] - cote[0] * w, t.b[1] - cote[1] * w, t.b[2] - cote[2] * w];
          const D: V3 = [t.b[0] + cote[0] * w, t.b[1] + cote[1] * w, t.b[2] + cote[2] * w];
          pousser(A, t.couleur, 0, 1);
          pousser(B, t.couleur, 0, -1);
          pousser(C, t.couleur, 0, -1);
          pousser(A, t.couleur, 0, 1);
          pousser(C, t.couleur, 0, -1);
          pousser(D, t.couleur, 0, 1);
        }
        for (const e of s.eclats) {
          const k = e.taille;
          const P = (x: number, y: number): V3 => [e.pos[0] + (droite[0] * x + haut[0] * y) * k, e.pos[1] + (droite[1] * x + haut[1] * y) * k, e.pos[2] + (droite[2] * x + haut[2] * y) * k];
          pousser(P(-1, -1), e.couleur, -1, -1);
          pousser(P(1, -1), e.couleur, 1, -1);
          pousser(P(1, 1), e.couleur, 1, 1);
          pousser(P(-1, -1), e.couleur, -1, -1);
          pousser(P(1, 1), e.couleur, 1, 1);
          pousser(P(-1, 1), e.couleur, -1, 1);
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.useProgram(lueur.p);
        gl.uniformMatrix4fv(lueur.u('uVP'), false, vp);
        delier();
        gl.bindBuffer(gl.ARRAY_BUFFER, dyn);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sommets), gl.DYNAMIC_DRAW);
        lier(
          lueur,
          [
            ['aPos', 3, 0],
            ['aCol', 4, 12],
            ['aUv', 2, 28],
          ],
          36,
        );
        gl.drawArrays(gl.TRIANGLES, 0, sommets.length / 9);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      return reperes.map((p) => {
        const x = vp[0]! * p[0] + vp[4]! * p[1] + vp[8]! * p[2] + vp[12]!;
        const y = vp[1]! * p[0] + vp[5]! * p[1] + vp[9]! * p[2] + vp[13]!;
        const w = vp[3]! * p[0] + vp[7]! * p[1] + vp[11]! * p[2] + vp[15]!;
        if (w <= 0.01) return undefined;
        return [(x / w + 1) / 2, (1 - y / w) / 2] as [number, number];
      });
    },
    detruire() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
