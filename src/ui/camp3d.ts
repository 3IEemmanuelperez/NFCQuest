// 6.90 : le camp en 3D. Un peu de terrain au premier plan, le feu au milieu (son cercle de pierres, ses bûches,
// ses flammes qui dansent, ses braises qui montent), trois tentes en cercle autour qu'il éclaire de sa lumière
// vacillante (avec les reflets de la toile, du chaudron), le bois rentré, des billots pour s'asseoir, la forêt
// alentour qui sort de la nuit, et le vrai ciel au-dessus. La caméra tourne lentement autour du feu.
import type { CielReel } from '../domaine/cielReel';
import { armerCielReel } from './cielGL';

type V3 = [number, number, number];
export interface DecorCamp {
  graine: number;
  /** Le sol : herbe, neige, sable, roche. */
  sol: 'herbe' | 'neige' | 'sable' | 'roche';
  /** Des arbres autour : des sapins, des feuillus (ou presque rien, au désert). */
  arbres: 'sapins' | 'feuillus' | 'rares';
}
export interface SceneCamp {
  t: number;
  /** L'angle de la caméra autour du feu, sa hauteur et sa distance (m). */
  angle: number;
  hauteur: number;
  distance: number;
  champ: number;
  /** 1 la nuit noire, 0 le grand jour. */
  nuit: number;
  ciel?: CielReel;
  zenith: V3;
  horizon: V3;
  /** La lumière du ciel (la lune la nuit, le soleil le jour) : direction et couleur. */
  astre: V3;
  coulAstre: V3;
}

const FLOATS = 10; // position 3, normale 3, couleur 3, brillance 1

const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aSpec;
uniform mat4 uVP;
varying vec3 vPos; varying vec3 vNor; varying vec3 vCol; varying float vSpec;
void main() { vPos = aPos; vNor = aNor; vCol = aCol; vSpec = aSpec; gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS = `
precision mediump float;
varying vec3 vPos; varying vec3 vNor; varying vec3 vCol; varying float vSpec;
uniform vec3 uFeu; uniform vec3 uCoulFeu; uniform float uForce; uniform vec3 uCam;
uniform vec3 uAstre; uniform vec3 uCoulAstre; uniform vec3 uAmbiant; uniform vec3 uBrume; uniform float uDensite;
void main() {
  vec3 n = normalize(vNor);
  vec3 v = normalize(uCam - vPos);
  if (dot(n, v) < 0.0) n = -n;
  // La lumière du feu : vacillante, qui tombe vite avec la distance.
  vec3 l = uFeu - vPos;
  float d = length(l);
  l /= d;
  float att = uForce / (1.0 + 0.09 * d * d);
  float dif = max(dot(n, l), 0.0) * 0.85 + 0.15;
  vec3 h = normalize(l + v);
  float spec = pow(max(dot(n, h), 0.0), 18.0 + vSpec * 60.0) * vSpec;
  vec3 c = vCol * uCoulFeu * dif * att + uCoulFeu * spec * att * 1.6;
  // La lumière du ciel (lune, ou soleil), et l'ambiance.
  c += vCol * (uCoulAstre * max(dot(n, uAstre), 0.0) + uAmbiant);
  float f = 1.0 - exp(-length(uCam - vPos) * uDensite);
  gl_FragColor = vec4(mix(c, uBrume, f), 1.0);
}`;

const VS_FOND = `attribute vec2 aP; varying vec2 vP; void main() { vP = aP; gl_Position = vec4(aP, 0.9999, 1.0); }`;
const FS_FOND = `
precision mediump float;
varying vec2 vP; uniform vec3 uZenith; uniform vec3 uHorizon; uniform float uAddition;
void main() { float k = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(uHorizon, uZenith, pow(k, 0.7)), uAddition); }`;

// Les flammes : quelques plans croisés qui font face à la caméra, une forme de flamme qui ondule.
const VS_FLAMME = `
attribute vec3 aP; // x : de −1 à 1, y : de 0 à 1, z : l'indice de la flamme
uniform mat4 uVP; uniform vec3 uDroite; uniform vec3 uFeu; uniform float uT;
varying vec2 vUV; varying float vK;
void main() {
  float k = aP.z;
  float ang = k * 2.4;
  vec3 c = uFeu + vec3(cos(ang), 0.0, sin(ang)) * 0.16 * step(0.5, k);
  float l = 0.9 - 0.1 * k + 0.1 * sin(uT * (3.0 + k) + k * 7.0);
  float hgt = 1.35 - 0.18 * k + 0.15 * sin(uT * (5.0 + k * 1.3) + k);
  vec3 p = c + uDroite * aP.x * l * 0.5 + vec3(0.0, aP.y * hgt, 0.0);
  vUV = aP.xy; vK = k;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS_FLAMME = `
precision highp float;
varying vec2 vUV; varying float vK; uniform float uT;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float y = vUV.y;
  float x = vUV.x + (bruit(vec2(y * 3.0 - uT * 2.2, vK * 5.0)) - 0.5) * 0.5 * y;
  float largeur = (1.0 - y) * (0.6 + 0.4 * sqrt(max(y, 0.0)));
  float n = bruit(vec2(x * 3.0 + vK * 9.0, y * 4.0 - uT * 4.0));
  // (smoothstep veut ses bornes dans l'ordre : on inverse à la main.)
  float a = (1.0 - smoothstep(largeur * 0.35, largeur, abs(x))) * (1.0 - smoothstep(0.55 + n * 0.3, 1.0, y));
  vec3 coeur = vec3(1.0, 0.92, 0.6);
  vec3 bord = vec3(1.0, 0.38, 0.06);
  vec3 c = mix(bord, coeur, smoothstep(0.2, 0.9, 1.0 - abs(x) / max(largeur, 0.01)) * (1.0 - y));
  gl_FragColor = vec4(c * a * 1.25, 1.0);
}`;

// Les braises qui montent, et la grande lueur autour du feu.
const VS_BRAISE = `
attribute vec2 aGraine;
uniform mat4 uVP; uniform vec3 uFeu; uniform float uT; uniform float uEchelle;
varying float vA;
void main() {
  float vit = 0.5 + aGraine.y * 0.9;
  float vie = fract(uT * vit * 0.25 + aGraine.x);
  float a = aGraine.x * 40.0 + uT * (0.5 + aGraine.y);
  vec3 p = uFeu + vec3(cos(a) * (0.1 + vie * 0.7), 0.3 + vie * 4.2, sin(a) * (0.1 + vie * 0.7));
  vA = (1.0 - vie) * smoothstep(0.0, 0.08, vie);
  gl_Position = uVP * vec4(p, 1.0);
  gl_PointSize = (2.0 + aGraine.y * 2.5) * uEchelle * (1.0 - vie * 0.6);
}`;
const FS_BRAISE = `
precision mediump float;
varying float vA;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard;
  gl_FragColor = vec4(vec3(1.0, 0.55, 0.15) * exp(-r * 3.0) * vA * 1.4, 1.0); }`;
const VS_HALO = `
attribute vec2 aP; uniform mat4 uVP; uniform vec3 uFeu; uniform vec3 uDroite; varying vec2 vP;
void main() { vP = aP; vec3 p = uFeu + vec3(0.0, 0.7, 0.0) + uDroite * aP.x * 3.2 + vec3(0.0, aP.y * 3.2, 0.0); gl_Position = uVP * vec4(p, 1.0); }`;
const FS_HALO = `
precision mediump float; varying vec2 vP; uniform float uForce;
void main() { float r = dot(vP, vP); gl_FragColor = vec4(vec3(1.0, 0.5, 0.18) * exp(-r * 3.5) * 0.22 * uForce, 1.0); }`;

/** Un petit hasard à graine. */
function hasardDe(g: number) {
  let s = g % 2147483646 || 1;
  return () => ((s = (s * 16807) % 2147483647), s / 2147483647);
}

class Geo {
  v: number[] = [];
  tri(a: V3, b: V3, c: V3, col: V3, spec = 0) {
    const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1;
    for (const p of [a, b, c]) this.v.push(...p, n[0] / l, n[1] / l, n[2] / l, ...col, spec);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3, spec = 0) {
    this.tri(a, b, c, col, spec);
    this.tri(a, c, d, col, spec);
  }
  /** Un cylindre de a à b (une bûche, un mât). */
  cyl(a: V3, b: V3, r: number, col: V3, seg = 7, spec = 0) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(...d);
    const z: V3 = [d[0] / L, d[1] / L, d[2] / L];
    const t: V3 = Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const x0: V3 = [z[1] * t[2] - z[2] * t[1], z[2] * t[0] - z[0] * t[2], z[0] * t[1] - z[1] * t[0]];
    const lx = Math.hypot(...x0);
    const x: V3 = [x0[0] / lx, x0[1] / lx, x0[2] / lx];
    const y: V3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const pt = (o: V3, k: number): V3 => {
      const an = (k / seg) * Math.PI * 2;
      return [o[0] + (x[0] * Math.cos(an) + y[0] * Math.sin(an)) * r, o[1] + (x[1] * Math.cos(an) + y[1] * Math.sin(an)) * r, o[2] + (x[2] * Math.cos(an) + y[2] * Math.sin(an)) * r];
    };
    for (let k = 0; k < seg; k++) {
      this.quad(pt(a, k), pt(a, k + 1), pt(b, k + 1), pt(b, k), col, spec);
      // Les bouts : le bois clair des coupes.
      const clair: V3 = [col[0] * 1.6, col[1] * 1.5, col[2] * 1.3];
      this.tri(a, pt(a, k + 1), pt(a, k), clair);
      this.tri(b, pt(b, k), pt(b, k + 1), clair);
    }
  }
  /** Une pierre : un petit polyèdre écrasé. */
  pierre(c: V3, r: number, col: V3, h: () => number) {
    const N = 6;
    const haut: V3 = [c[0], c[1] + r * 0.9, c[2]];
    const anneau: V3[] = Array.from({ length: N }, (_, k) => {
      const a = (k / N) * Math.PI * 2 + h();
      const rr = r * (0.8 + h() * 0.4);
      return [c[0] + Math.cos(a) * rr, c[1] + r * 0.25, c[2] + Math.sin(a) * rr];
    });
    for (let k = 0; k < N; k++) {
      const p = anneau[k]!;
      const q = anneau[(k + 1) % N]!;
      this.tri(haut, q, p, col, 0.15);
      this.quad(p, q, [q[0], c[1], q[2]], [p[0], c[1], p[2]], col);
    }
  }
  /** Un sapin : des cônes empilés sur un tronc. */
  sapin(c: V3, s: number, col: V3) {
    this.cyl(c, [c[0], c[1] + s * 0.3, c[2]], s * 0.06, [0.25, 0.16, 0.1], 5);
    for (let e = 0; e < 3; e++) {
      const y0 = c[1] + s * (0.2 + e * 0.25);
      const R = s * (0.42 - e * 0.1);
      const pointe: V3 = [c[0], y0 + s * 0.45, c[2]];
      for (let k = 0; k < 7; k++) {
        const a0 = (k / 7) * Math.PI * 2;
        const a1 = ((k + 1) / 7) * Math.PI * 2;
        this.tri(pointe, [c[0] + Math.cos(a1) * R, y0, c[2] + Math.sin(a1) * R], [c[0] + Math.cos(a0) * R, y0, c[2] + Math.sin(a0) * R], col);
      }
    }
  }
  /** Un feuillu : un tronc et une boule de feuillage. */
  feuillu(c: V3, s: number, col: V3) {
    this.cyl(c, [c[0], c[1] + s * 0.45, c[2]], s * 0.07, [0.28, 0.19, 0.12], 5);
    const o: V3 = [c[0], c[1] + s * 0.72, c[2]];
    const R = s * 0.38;
    const anneau = (j: number) => Array.from({ length: 8 }, (_, k) => {
      const ph = (j / 4) * Math.PI;
      const a = (k / 8) * Math.PI * 2;
      return [o[0] + Math.sin(ph) * Math.cos(a) * R, o[1] + Math.cos(ph) * R * 0.85, o[2] + Math.sin(ph) * Math.sin(a) * R] as V3;
    });
    for (let j = 0; j < 4; j++) {
      const A = anneau(j);
      const B = anneau(j + 1);
      for (let k = 0; k < 8; k++) this.quad(A[k]!, A[(k + 1) % 8]!, B[(k + 1) % 8]!, B[k]!, col);
    }
  }
}

/** Une tente en A, l'ouverture tournée vers le feu : sa toile, son mât, ses haubans et ses piquets. */
function tente(g: Geo, cx: number, cz: number, vers: number, toile: V3) {
  const L = 2.3; // la longueur
  const W = 1.9; // la largeur
  const H = 1.45; // la hauteur du faîte
  const ax: V3 = [Math.cos(vers), 0, Math.sin(vers)]; // vers le feu
  const lat: V3 = [-ax[2], 0, ax[0]];
  const P = (a: number, l: number, y: number): V3 => [cx + ax[0] * a + lat[0] * l, y, cz + ax[2] * a + lat[2] * l];
  const avantF = P(L / 2, 0, H);
  const arriereF = P(-L / 2, 0, H);
  const avG = P(L / 2 + 0.12, -W / 2, 0.02);
  const avD = P(L / 2 + 0.12, W / 2, 0.02);
  const arG = P(-L / 2 - 0.12, -W / 2, 0.02);
  const arD = P(-L / 2 - 0.12, W / 2, 0.02);
  // Les deux pans (un peu de brillance : la toile cirée accroche la lumière du feu).
  g.quad(arG, avG, avantF, arriereF, toile, 0.35);
  g.quad(avD, arD, arriereF, avantF, toile, 0.35);
  // Le fond, fermé.
  g.tri(arD, arG, arriereF, [toile[0] * 0.9, toile[1] * 0.9, toile[2] * 0.9], 0.3);
  // L'ouverture : deux rabats relevés, et l'ombre de l'intérieur.
  const rabat: V3 = [toile[0] * 0.85, toile[1] * 0.85, toile[2] * 0.85];
  const milieu = P(L / 2 + 0.05, 0, 0.02);
  g.tri(avG, P(L / 2 + 0.35, -W * 0.42, 0.9), avantF, rabat, 0.3);
  g.tri(avD, avantF, P(L / 2 + 0.35, W * 0.42, 0.9), rabat, 0.3);
  g.tri(P(L / 2 - 0.02, -W * 0.3, 0.02), milieu, P(L / 2 - 0.02, 0, H * 0.75), [0.05, 0.04, 0.04]);
  g.tri(milieu, P(L / 2 - 0.02, W * 0.3, 0.02), P(L / 2 - 0.02, 0, H * 0.75), [0.05, 0.04, 0.04]);
  // Le mât de l'avant, le faîtage.
  g.cyl(P(L / 2 + 0.02, 0, 0), P(L / 2 + 0.02, 0, H + 0.18), 0.03, [0.35, 0.23, 0.13]);
  g.cyl(avantF, arriereF, 0.025, [0.3, 0.2, 0.12], 5);
  // Les haubans et les piquets.
  for (const [pf, pp] of [
    [avantF, P(L / 2 + 1.3, 0, 0)],
    [arriereF, P(-L / 2 - 1.3, 0, 0)],
  ] as [V3, V3][]) {
    g.cyl(pf, pp, 0.008, [0.75, 0.7, 0.58], 3);
    g.cyl(pp, [pp[0], 0.18, pp[2]], 0.02, [0.4, 0.28, 0.16], 4);
  }
}

export interface MoteurCamp {
  dessiner(s: SceneCamp, L: number, H: number): void;
  detruire(): void;
}

export function armerCamp(canvas: HTMLCanvasElement, decor: DecorCamp): MoteurCamp | undefined {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) return undefined;
  const prog = (vs: string, fs: string) => {
    const sh = (t: number, src: string) => {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
    return { p, u: (n: string) => gl.getUniformLocation(p, n), a: (n: string) => gl.getAttribLocation(p, n) };
  };
  const maille = prog(VS, FS);
  const fond = prog(VS_FOND, FS_FOND);
  const flamme = prog(VS_FLAMME, FS_FLAMME);
  const braise = prog(VS_BRAISE, FS_BRAISE);
  const halo = prog(VS_HALO, FS_HALO);
  const ciel = armerCielReel(gl);

  // ——— La scène, construite une fois ———
  const h = hasardDe(decor.graine);
  const g = new Geo();
  const solCol: V3 = decor.sol === 'neige' ? [0.82, 0.84, 0.9] : decor.sol === 'sable' ? [0.62, 0.52, 0.36] : decor.sol === 'roche' ? [0.42, 0.4, 0.38] : [0.26, 0.33, 0.17];
  const hSol = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    return r < 2.5 ? 0 : (Math.sin(x * 0.31 + decor.graine) * Math.cos(z * 0.27) * 0.35 + Math.sin(x * 0.11 - z * 0.13) * 0.6) * Math.min(1, (r - 2.5) / 6);
  };
  // Le sol : des anneaux autour du feu, plus clairsemés au loin.
  const RAYONS = [0, 0.9, 1.6, 2.5, 3.6, 5, 7, 9.5, 13, 18, 25, 34, 48];
  const SEG = 36;
  for (let i = 0; i < RAYONS.length - 1; i++)
    for (let k = 0; k < SEG; k++) {
      const pt = (r: number, kk: number): V3 => {
        const a = (kk / SEG) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        return [x, hSol(x, z), z];
      };
      const r0 = RAYONS[i]!;
      const r1 = RAYONS[i + 1]!;
      // La cendre au pied du feu, l'herbe foulée autour, puis le sol.
      const v = (h() - 0.5) * 0.06;
      const col: V3 = r1 <= 0.9 ? [0.09, 0.08, 0.07] : r1 <= 1.6 ? [0.2, 0.17, 0.13] : r1 <= 5 ? [solCol[0] * 0.8 + 0.04 + v, solCol[1] * 0.78 + 0.03 + v, solCol[2] * 0.75 + v] : [solCol[0] + v, solCol[1] + v, solCol[2] + v];
      g.quad(pt(r0, k), pt(r1, k), pt(r1, k + 1), pt(r0, k + 1), col, decor.sol === 'neige' ? 0.25 : 0.02);
    }
  // Le cercle de pierres.
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * Math.PI * 2;
    g.pierre([Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82], 0.16 + h() * 0.07, [0.36 + h() * 0.08, 0.34, 0.32], h);
  }
  // Les bûches en tipi, et deux braises couchées.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    g.cyl([Math.cos(a) * 0.55, 0.06, Math.sin(a) * 0.55], [Math.cos(a) * 0.08, 0.62, Math.sin(a) * 0.08], 0.065, [0.18, 0.11, 0.07]);
  }
  g.cyl([-0.5, 0.07, 0.2], [0.45, 0.07, -0.25], 0.07, [0.12, 0.07, 0.05]);
  // Le trépied et le chaudron (le métal brille au feu).
  const tp: V3 = [0, 1.75, 0];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 1;
    g.cyl([Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15], tp, 0.03, [0.3, 0.2, 0.12], 5);
  }
  g.cyl(tp, [0, 1.25, 0], 0.008, [0.25, 0.25, 0.25], 3);
  {
    const c: V3 = [0, 1.02, 0];
    const metal: V3 = [0.16, 0.15, 0.15];
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 10; k++) {
        const anneau = (jj: number, kk: number): V3 => {
          const ph = (Math.PI / 2) * (jj / 4) + Math.PI / 2;
          const a = (kk / 10) * Math.PI * 2;
          return [c[0] + Math.sin(ph) * Math.cos(a) * 0.26, c[1] + Math.cos(ph) * 0.24 + 0.2, c[2] + Math.sin(ph) * Math.sin(a) * 0.26];
        };
        g.quad(anneau(j, k), anneau(j, k + 1), anneau(j + 1, k + 1), anneau(j + 1, k), metal, 1);
      }
  }
  // Les trois tentes, en cercle autour du feu, l'ouverture vers lui.
  const TOILES: V3[] = [
    [0.72, 0.63, 0.46],
    [0.55, 0.42, 0.26],
    [0.36, 0.43, 0.3],
  ];
  const decal = h() * Math.PI * 2;
  for (let k = 0; k < 3; k++) {
    const a = decal + (k / 3) * Math.PI * 2;
    const R = 4.4;
    tente(g, Math.cos(a) * R, Math.sin(a) * R, a + Math.PI, TOILES[k]!);
    // Un billot pour s'asseoir, entre la tente et le feu ; du bois rangé à côté d'elle.
    const b = a + 0.55;
    g.cyl([Math.cos(b) * 2.3 - 0.35 * Math.sin(b), 0.2, Math.sin(b) * 2.3 + 0.35 * Math.cos(b)], [Math.cos(b) * 2.3 + 0.35 * Math.sin(b), 0.2, Math.sin(b) * 2.3 - 0.35 * Math.cos(b)], 0.2, [0.3, 0.2, 0.12], 8);
    if (k === 1) {
      const c = a - 0.55;
      for (let j = 0; j < 7; j++) {
        const rang = j < 4 ? 0 : 1;
        const off = rang === 0 ? j - 1.5 : j - 5;
        const cx = Math.cos(c) * 5.2 + Math.cos(c + Math.PI / 2) * off * 0.17;
        const cz = Math.sin(c) * 5.2 + Math.sin(c + Math.PI / 2) * off * 0.17;
        const y = 0.08 + rang * 0.15;
        g.cyl([cx - Math.cos(c) * 0.5, y, cz - Math.sin(c) * 0.5], [cx + Math.cos(c) * 0.5, y, cz + Math.sin(c) * 0.5], 0.08, [0.26 + h() * 0.06, 0.17, 0.1], 6);
      }
    }
  }
  // La forêt alentour.
  const nbArbres = decor.arbres === 'rares' ? 10 : 46;
  for (let k = 0; k < nbArbres; k++) {
    const a = h() * Math.PI * 2;
    const r = 11 + h() * 30;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 4 + h() * 5;
    const vert: V3 = decor.sol === 'neige' ? [0.16, 0.22, 0.18] : [0.1 + h() * 0.04, 0.2 + h() * 0.06, 0.1];
    if (decor.arbres === 'feuillus' && h() < 0.7) g.feuillu([x, hSol(x, z) - 0.1, z], s, [vert[0] + 0.05, vert[1] + 0.05, vert[2]]);
    else g.sapin([x, hSol(x, z) - 0.1, z], s, vert);
  }
  // Quelques rochers.
  for (let k = 0; k < 8; k++) {
    const a = h() * Math.PI * 2;
    const r = 7 + h() * 12;
    g.pierre([Math.cos(a) * r, hSol(Math.cos(a) * r, Math.sin(a) * r) - 0.1, Math.sin(a) * r], 0.4 + h() * 0.6, [0.38, 0.37, 0.35], h);
  }

  const tScene = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, tScene);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
  const nScene = g.v.length / FLOATS;
  const tFond = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, tFond);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
  const fl: number[] = [];
  for (let k = 0; k < 5; k++) fl.push(-1, 0, k, 1, 0, k, 1, 1, k, -1, 0, k, 1, 1, k, -1, 1, k);
  const tFlamme = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, tFlamme);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(fl), gl.STATIC_DRAW);
  const NB_BRAISES = 70;
  const tBraise = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, tBraise);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: NB_BRAISES * 2 }, () => h())), gl.STATIC_DRAW);

  const lier = (pr: ReturnType<typeof prog>, b: WebGLBuffer, attrs: [string, number, number][], stride: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const actifs: number[] = [];
    for (const [n, t, o] of attrs) {
      const a = pr.a(n);
      if (a < 0) continue;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, t, gl.FLOAT, false, stride, o);
      actifs.push(a);
    }
    return () => actifs.forEach((a) => gl.disableVertexAttribArray(a));
  };

  return {
    dessiner(s, L, H) {
      if (canvas.width !== L || canvas.height !== H) {
        canvas.width = L;
        canvas.height = H;
      }
      gl.viewport(0, 0, L, H);
      // La caméra, qui tourne autour du feu.
      const cam: V3 = [Math.cos(s.angle) * s.distance, s.hauteur, Math.sin(s.angle) * s.distance];
      const cible: V3 = [0, 0.8, 0];
      const f = norm([cible[0] - cam[0], cible[1] - cam[1], cible[2] - cam[2]]);
      const r = norm(croix(f, [0, 1, 0]));
      const u = croix(r, f);
      const vue = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -point(r, cam), -point(u, cam), point(f, cam), 1]);
      const proj = perspective(s.champ, L / H, 0.1, 400);
      const vp = mult(proj, vue);
      // La flamme vit : sa lumière vacille.
      const t = s.t;
      const force = 1.05 + 0.12 * Math.sin(t * 13.1) + 0.08 * Math.sin(t * 23.7 + 1) + 0.06 * Math.sin(t * 5.3 + 2);

      // Le fond du ciel, puis les astres par-dessus (en addition), puis la scène.
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(fond.p);
      gl.uniform3fv(fond.u('uZenith'), s.zenith);
      gl.uniform3fv(fond.u('uHorizon'), s.horizon);
      gl.uniform1f(fond.u('uAddition'), 1);
      let fin = lier(fond, tFond, [['aP', 2, 0]], 8);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      fin();
      if (s.ciel) ciel.dessiner(vp, s.ciel, { voile: s.ciel.nuit, echelle: Math.min(2, devicePixelRatio || 1), champ: s.champ, H, jour: 1 - s.nuit });

      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(maille.p);
      gl.uniformMatrix4fv(maille.u('uVP'), false, vp);
      gl.uniform3fv(maille.u('uFeu'), [0, 0.75, 0]);
      gl.uniform3fv(maille.u('uCoulFeu'), [1.0, 0.55, 0.22]);
      gl.uniform1f(maille.u('uForce'), force * (0.8 + s.nuit * 1.1));
      gl.uniform3fv(maille.u('uCam'), cam);
      gl.uniform3fv(maille.u('uAstre'), s.astre);
      gl.uniform3fv(maille.u('uCoulAstre'), s.coulAstre.map((c) => c * (s.nuit > 0.5 ? 0.35 : 1)));
      gl.uniform3fv(maille.u('uAmbiant'), [s.horizon[0] * 0.35 + 0.015, s.horizon[1] * 0.35 + 0.015, s.horizon[2] * 0.35 + 0.025]);
      gl.uniform3fv(maille.u('uBrume'), s.horizon);
      gl.uniform1f(maille.u('uDensite'), 0.022);
      fin = lier(
        maille,
        tScene,
        [
          ['aPos', 3, 0],
          ['aNor', 3, 12],
          ['aCol', 3, 24],
          ['aSpec', 1, 36],
        ],
        FLOATS * 4,
      );
      gl.drawArrays(gl.TRIANGLES, 0, nScene);
      fin();

      // Les flammes, les braises, la lueur : de la lumière qui s'ajoute.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(halo.p);
      gl.uniformMatrix4fv(halo.u('uVP'), false, vp);
      gl.uniform3fv(halo.u('uFeu'), [0, 0, 0]);
      gl.uniform3fv(halo.u('uDroite'), r);
      gl.uniform1f(halo.u('uForce'), force);
      gl.disable(gl.DEPTH_TEST);
      fin = lier(halo, tFond, [['aP', 2, 0]], 8);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      fin();
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(flamme.p);
      gl.uniformMatrix4fv(flamme.u('uVP'), false, vp);
      gl.uniform3fv(flamme.u('uDroite'), r);
      gl.uniform3fv(flamme.u('uFeu'), [0, 0.12, 0]);
      gl.uniform1f(flamme.u('uT'), t);
      fin = lier(flamme, tFlamme, [['aP', 3, 0]], 12);
      gl.drawArrays(gl.TRIANGLES, 0, fl.length / 3);
      fin();
      gl.useProgram(braise.p);
      gl.uniformMatrix4fv(braise.u('uVP'), false, vp);
      gl.uniform3fv(braise.u('uFeu'), [0, 0.3, 0]);
      gl.uniform1f(braise.u('uT'), t);
      gl.uniform1f(braise.u('uEchelle'), Math.min(2, devicePixelRatio || 1));
      fin = lier(braise, tBraise, [['aGraine', 2, 0]], 8);
      gl.drawArrays(gl.POINTS, 0, NB_BRAISES);
      fin();
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
    detruire() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const point = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function perspective(fov: number, asp: number, n: number, f: number): Float32Array {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
}
function mult(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i]! * b[j * 4]! + a[4 + i]! * b[j * 4 + 1]! + a[8 + i]! * b[j * 4 + 2]! + a[12 + i]! * b[j * 4 + 3]!;
  return o;
}
