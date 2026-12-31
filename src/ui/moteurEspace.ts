// 6.84 : le moteur de l'espace. Au fond, le ciel : des étoiles (de trois éclats), la Voie lactée en écharpe, la
// lueur de notre étoile. Puis les astres, du plus lointain au plus proche : des globes peints dans le shader
// (continents, mers, calottes, nuages, laves qui luisent, bandes des géantes, cratères des lunes), leur halo
// d'atmosphère, leurs anneaux, leurs astéroïdes. Enfin notre vaisseau. Tout est en kilomètres, dessiné autour de
// la caméra (les distances sont immenses : chaque astre a sa propre profondeur).
import { positionCroisiere, type Corps, type Croisiere, type Systeme, type V3 } from '../domaine/espace';
import { nefVersAerien } from './aerien';
import { construireMoyeu, construireRoue } from './stationEspace';
import { construireQuestOfShadows, construireQuestOfTheStars } from './corsairesEspace';
import { construireQuesterprise } from './questerprise';
import { vaisseauPerso } from './vaisseauxPerso';

type M4 = Float32Array;

function mult(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i]! * b[j * 4]! + a[4 + i]! * b[j * 4 + 1]! + a[8 + i]! * b[j * 4 + 2]! + a[12 + i]! * b[j * 4 + 3]!;
  return o;
}
function perspective(fov: number, asp: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
const cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

const VS_FOND = `
attribute vec2 aPos; varying vec2 vNdc;
void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.999, 1.0); }`;

const FS_FOND = `
precision highp float;
varying vec2 vNdc;
uniform vec3 uAvant; uniform vec3 uDroite; uniform vec3 uHaut; uniform float uTanX; uniform float uTanY;
uniform vec3 uSoleil; uniform vec3 uCoulEtoile; uniform float uTaille;
uniform vec3 uVoie; uniform vec3 uCoeur; uniform vec3 uAxe; uniform vec3 uLoinDir; uniform float uLoinEclat;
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
  float k = length(f - o * 0.7);
  return smoothstep(0.08, 0.0, k) * (r - seuil) / (1.0 - seuil);
}
void main() {
  vec3 d = normalize(uAvant + uDroite * vNdc.x * uTanX + uHaut * vNdc.y * uTanY);
  vec3 c = vec3(0.004, 0.005, 0.012);
  // La Voie lactée : une écharpe autour du ciel, nuageuse, plus dense en son cœur.
  vec3 nv = normalize(uAxe);
  float b = dot(d, nv);
  float ech = exp(-b * b * 18.0);
  float n = bruit(d * 6.0) * 0.6 + bruit(d * 15.0) * 0.3 + bruit(d * 40.0) * 0.1;
  c += uVoie * ech * (0.25 + 0.75 * n) * 0.55;
  c += uCoeur * exp(-b * b * 70.0) * n * 0.35;
  // 6.87 : au loin, une autre galaxie (la nôtre, vue d'ailleurs) : une petite spirale pâle.
  if (uLoinEclat > 0.0) {
    float l = 1.0 - max(dot(d, uLoinDir), 0.0);
    vec3 q = d - uLoinDir;
    float tache = exp(-l * 9000.0) * (0.6 + 0.4 * bruit(d * 260.0)) + exp(-l * 1600.0) * 0.25 * bruit(d * 120.0 + q * 40.0);
    c += vec3(0.9, 0.85, 1.0) * tache * uLoinEclat;
  }
  // Les étoiles : trois couches (les plus fines dans l'écharpe).
  float s = etoiles(d, 220.0, 0.93) * 0.8 + etoiles(d, 90.0, 0.965) * 1.1 + etoiles(d, 400.0, 0.9 - ech * 0.12) * 0.45;
  float teinte = h3(floor(d * 220.0));
  c += s * mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.88, 0.72), teinte);
  // Notre étoile : un disque éblouissant et sa lueur.
  float a = max(dot(d, uSoleil), 0.0);
  c += uCoulEtoile * (smoothstep(1.0 - uTaille, 1.0 - uTaille * 0.85, a) * 3.0 + pow(a, 900.0) * 1.5 + pow(a, 60.0) * 0.25 + pow(a, 8.0) * 0.04);
  gl_FragColor = vec4(c, 1.0);
}`;

const VS_ASTRE = `
attribute vec3 aPos;
uniform mat4 uVP; uniform vec3 uCentre; uniform float uRayon;
varying vec3 vN; varying vec3 vMonde;
void main() { vN = aPos; vec3 m = uCentre + aPos * uRayon; vMonde = m; gl_Position = uVP * vec4(m, 1.0); }`;

const FS_ASTRE = `
precision highp float;
varying vec3 vN; varying vec3 vMonde;
uniform vec3 uSoleilDir; uniform vec3 uCam;
uniform vec3 uCreux0; uniform vec3 uCreux1; uniform vec3 uTerre0; uniform vec3 uTerre1; uniform vec3 uBrume; uniform vec3 uNuage;
uniform float uNiveau; uniform float uNuages; uniform float uGraine; uniform float uSorte; uniform float uT; uniform float uCalottes; uniform float uLuisent;
uniform vec3 uBandes[6];
// 6.121.1 : un hasard sans sinus : sur les puces des téléphones, sin() de grands nombres perd toute précision (la
// surface d'une planète tournait alors à l'aplat, ou ressemblait à celle d'une autre).
float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float bruit(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * bruit(p); p = p * 2.03 + 11.0; a *= 0.5; } return s; }
vec3 bande(float t) {
  t = fract(t) * 6.0;
  int i = int(floor(t));
  vec3 a = uBandes[0]; vec3 b = uBandes[1];
  for (int k = 0; k < 6; k++) { if (k == i) { a = uBandes[k]; b = uBandes[k == 5 ? 0 : k + 1]; } }
  return mix(a, b, smoothstep(0.2, 0.8, fract(t)));
}
void main() {
  vec3 n = normalize(vN);
  vec3 p = n * 2.2 + uGraine;
  vec3 c;
  float lueur = 0.0;
  if (uSorte > 1.5) {
    // Une lune : des gris, des cratères.
    float f = fbm(p * 2.0);
    c = mix(uTerre0, uTerre1, f);
    float cr = bruit(p * 9.0); float cr2 = bruit(p * 23.0);
    c *= 0.75 + 0.35 * smoothstep(0.62, 0.7, cr) - 0.25 * smoothstep(0.7, 0.8, cr) + 0.1 * cr2;
  } else if (uSorte > 0.5) {
    // Une géante : des bandes en latitude, qui ondulent.
    float lat = n.y * 3.0 + fbm(p * vec3(1.0, 6.0, 1.0)) * 0.35 + sin(n.x * 4.0 + uT * 0.01) * 0.04;
    c = bande(lat * 0.5 + 0.5);
  } else {
    float f = fbm(p);
    float mer = smoothstep(uNiveau - 0.02, uNiveau + 0.02, f);
    vec3 eau = mix(uCreux0, uCreux1, smoothstep(uNiveau - 0.25, uNiveau, f));
    vec3 terre = mix(uTerre0, uTerre1, smoothstep(uNiveau, uNiveau + 0.3, f) + bruit(p * 12.0) * 0.15);
    c = mix(eau, terre, mer);
    if (uLuisent > 0.5) lueur = (1.0 - mer) * 0.8;
    if (uCalottes > 0.5) c = mix(c, vec3(0.95, 0.97, 1.0), smoothstep(0.72, 0.8, abs(n.y) + f * 0.12));
    // Les nuages, qui tournent lentement.
    float nu = fbm(p * 1.6 + vec3(uT * 0.004, 0.0, 0.0));
    c = mix(c, uNuage, smoothstep(1.0 - uNuages * 0.6, 1.05 - uNuages * 0.45, nu) * 0.9);
  }
  float l = dot(n, uSoleilDir);
  // Le jour s'étend jusqu'au bord (un globe vu « plein » reste éclairé jusqu'à son limbe), la nuit tombe au terminateur.
  float jour = smoothstep(-0.12, 0.12, l);
  vec3 col = c * (0.03 + jour * (0.45 + 0.75 * max(l, 0.0))) + c * lueur * (1.0 - jour * 0.7);
  // Le halo d'atmosphère, au bord du disque, côté jour.
  vec3 v = normalize(uCam - vMonde);
  float bord = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  if (uSorte < 1.5) col += uBrume * bord * (0.15 + 0.85 * smoothstep(-0.3, 0.4, l)) * 0.9;
  // 6.121.1 : une exposition douce : une planète claire (un désert, une banquise), pleinement éclairée, ne tourne plus
  // au disque blanc sans relief ; les sombres ne changent presque pas.
  col = vec3(1.0) - exp(-col * 1.25);
  gl_FragColor = vec4(col, 1.0);
}`;

const VS_ANNEAU = `
attribute vec2 aPos;
uniform mat4 uVP; uniform vec3 uCentre; uniform float uRi; uniform float uRe; uniform vec3 uAxeA; uniform vec3 uAxeB;
varying float vR; varying vec3 vMonde;
void main() {
  float r = mix(uRi, uRe, aPos.x);
  vR = aPos.x;
  vec3 m = uCentre + (uAxeA * cos(aPos.y) + uAxeB * sin(aPos.y)) * r;
  vMonde = m;
  gl_Position = uVP * vec4(m, 1.0);
}`;

const FS_ANNEAU = `
precision highp float;
varying float vR; varying vec3 vMonde;
uniform vec3 uCoul; uniform vec3 uSoleilDir; uniform vec3 uCentre; uniform float uRayon; uniform float uGraine;
float h1(float x) { float p = fract((x + uGraine) * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main() {
  float x = vR * 60.0;
  float i = floor(x);
  float a = mix(h1(i), h1(i + 1.0), smoothstep(0.0, 1.0, fract(x)));
  a = a * 0.75 + 0.25 * h1(floor(vR * 300.0));
  a *= smoothstep(0.0, 0.05, vR) * smoothstep(1.0, 0.92, vR);
  // L'ombre de la planète sur ses anneaux.
  vec3 q = vMonde - uCentre;
  float t = dot(q, -uSoleilDir);
  float ombre = (t > 0.0 && length(q + uSoleilDir * t) < uRayon) ? 0.15 : 1.0;
  gl_FragColor = vec4(uCoul * ombre * (0.55 + 0.45 * a), a * 0.85);
}`;

const VS_MAILLE = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aCol;
uniform mat4 uVP; uniform mat4 uModel;
varying vec3 vNor; varying vec4 vCol;
void main() { vNor = mat3(uModel) * aNor; vCol = aCol; gl_Position = uVP * uModel * vec4(aPos, 1.0); }`;

const FS_MAILLE = `
precision highp float;
varying vec3 vNor; varying vec4 vCol;
uniform vec3 uSoleilDir; uniform vec3 uCoulEtoile;
void main() {
  vec3 n = normalize(gl_FrontFacing ? vNor : -vNor);
  float l = max(dot(n, uSoleilDir), 0.0);
  // Un peu de lumière diffuse (les astres, les étoiles) pour qu'on devine la coque à l'ombre ; ses feux, sans éblouir.
  vec3 c = vCol.rgb * (0.24 + uCoulEtoile * l * 0.95) + vCol.rgb * vCol.a * 0.75;
  gl_FragColor = vec4(c, 1.0);
}`;

export interface SceneEspace {
  t: number;
  /** La caméra (km, monde), son regard (unitaire), son angle de vue vertical. */
  cam: V3;
  avant: V3;
  champ: number;
  /** Le vaisseau : position (km), cap et site, et son style ; caché si l'on est à bord, dedans. */
  /** 6.124.2 : son roulis (rad), et un écart sur le côté (en unités de position), pour qu'il vive en hyperespace. */
  vaisseau: { pos: V3; cap: number; site: number; style: string; roulis?: number; ecart?: number };
  interieur?: boolean;
}

export interface MoteurEspace {
  dessiner(s: SceneEspace, L: number, H: number): void;
  /** 6.102 : les vaisseaux autonomes qui croisent dans ce système (leur id, leur longueur en mètres, leur boucle). */
  poserAutonomes(liste: { id: string; longueur: number; croisiere: Croisiere }[]): void;
  detruire(): void;
}

/** Une sphère unité (latitude, longitude). */
function sphere(lat = 40, lon = 64): Float32Array {
  const v: number[] = [];
  const P = (i: number, j: number) => {
    const th = (i / lat) * Math.PI;
    const ph = (j / lon) * Math.PI * 2;
    return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
  };
  for (let i = 0; i < lat; i++)
    for (let j = 0; j < lon; j++) {
      const a = P(i, j);
      const b = P(i + 1, j);
      const c = P(i + 1, j + 1);
      const d = P(i, j + 1);
      v.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  return new Float32Array(v);
}

/** L'anneau : des bandes (rayon de 0 à 1, angle de 0 à 2π). */
function anneau(seg = 96): Float32Array {
  const v: number[] = [];
  for (let j = 0; j < seg; j++) {
    const a0 = (j / seg) * Math.PI * 2;
    const a1 = ((j + 1) / seg) * Math.PI * 2;
    v.push(0, a0, 1, a0, 1, a1, 0, a0, 1, a1, 0, a1);
  }
  return new Float32Array(v);
}

/** Une ceinture d'astéroïdes : des cailloux (octaèdres écrasés) autour d'un astre, en kilomètres, centrés sur lui. */
function ceinture(c: Corps): Float32Array {
  let n = (c.monde.graine % 997) + 1;
  const h = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  const v: number[] = [];
  const r0 = c.rayon * (c.anneaux ? 2.9 : 1.8);
  const r1 = r0 + c.rayon * 0.9;
  for (let k = 0; k < 900; k++) {
    const a = h() * Math.PI * 2;
    const r = r0 + (r1 - r0) * h();
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = (h() - 0.5) * c.rayon * 0.12;
    const t = c.rayon * (0.004 + h() * 0.012);
    const g = 0.35 + h() * 0.25;
    const col = [g, g * 0.95, g * 0.9, 0];
    const p = [
      [x + t, y, z],
      [x - t, y, z],
      [x, y + t * 0.6, z],
      [x, y - t * 0.6, z],
      [x, y, z + t],
      [x, y, z - t],
    ];
    const faces = [
      [0, 2, 4],
      [2, 1, 4],
      [1, 3, 4],
      [3, 0, 4],
      [2, 0, 5],
      [1, 2, 5],
      [3, 1, 5],
      [0, 3, 5],
    ];
    for (const f of faces) {
      const a0 = p[f[0]!]!;
      const b0 = p[f[1]!]!;
      const c0 = p[f[2]!]!;
      const nn = norm(cr(sub(b0 as V3, a0 as V3), sub(c0 as V3, a0 as V3)));
      for (const q of [a0, b0, c0]) v.push(q[0]!, q[1]!, q[2]!, ...nn, ...col);
    }
  }
  return new Float32Array(v);
}

export function armerEspace(toile: HTMLCanvasElement, sys: Systeme): MoteurEspace | undefined {
  const gl = toile.getContext('webgl', { antialias: true });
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
    const u = (n: string) => gl.getUniformLocation(p, n);
    const a = (n: string) => gl.getAttribLocation(p, n);
    return { p, u, a };
  };
  const fond = prog(VS_FOND, FS_FOND);
  const astre = prog(VS_ASTRE, FS_ASTRE);
  const pAnneau = prog(VS_ANNEAU, FS_ANNEAU);
  const maille = prog(VS_MAILLE, FS_MAILLE);
  const tampon = (d: Float32Array) => {
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return { b, n: d.length };
  };
  const tFond = tampon(new Float32Array([-1, -1, 3, -1, -1, 3]));
  const tSphere = tampon(sphere());
  const tAnneau = tampon(anneau());
  const ceintures = new Map<string, { b: WebGLBuffer; n: number }>();
  for (const c of sys.corps) if (c.asteroides) ceintures.set(c.id, tampon(ceinture(c)));
  const tRoue = tampon(construireRoue());
  const tMoyeu = tampon(construireMoyeu());
  const vaisseaux = new Map<string, { b: WebGLBuffer; n: number }>();
  const vaisseau = (style: string) => {
    let v = vaisseaux.get(style);
    if (!v) {
      // 6.99 : son propre vaisseau (« perso:<id> »), s'il est chargé ; sinon, l'USS Questerprise en attendant.
      const perso = style.startsWith('perso:') ? vaisseauPerso(style.slice(6)) : undefined;
      if (style.startsWith('perso:') && !perso) return vaisseau('questerprise');
      const f = perso ? perso.faces : style === 'etoiles' ? construireQuestOfTheStars() : style === 'ombres' ? construireQuestOfShadows() : construireQuesterprise();
      v = tampon(nefVersAerien(f, 1.25));
      vaisseaux.set(style, v);
    }
    return v;
  };
  const lier = (p: ReturnType<typeof prog>, attrs: [string, number, number][], stride: number) => {
    for (const [n, k, o] of attrs) {
      const a = p.a(n);
      if (a < 0) continue;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, k, gl.FLOAT, false, stride, o);
    }
  };
  const c01 = (c: number[]): V3 => [c[0]! / 255, c[1]! / 255, c[2]! / 255];

  let autonomes: { id: string; longueur: number; croisiere: Croisiere }[] = [];
  return {
    poserAutonomes(liste) {
      autonomes = liste;
    },
    dessiner(s, L, H) {
      if (toile.width !== L || toile.height !== H) {
        toile.width = L;
        toile.height = H;
      }
      gl.viewport(0, 0, L, H);
      const asp = L / H;
      const tanY = Math.tan(s.champ / 2);
      const avant = norm(s.avant);
      const droite = norm(cr(avant, [0, 1, 0]));
      const haut = cr(droite, avant);
      // La vue, la caméra à l'origine : tout se dessine relativement à elle.
      const vue = new Float32Array([droite[0], haut[0], -avant[0], 0, droite[1], haut[1], -avant[1], 0, droite[2], haut[2], -avant[2], 0, 0, 0, 0, 1]);
      const etoileRel = sub([0, 0, 0], s.cam);
      const dEtoile = Math.hypot(...etoileRel);
      const soleilVue = norm(etoileRel);
      const coulEtoile = c01(sys.etoile.couleur);

      // 1. Le fond : les étoiles, la Voie lactée, notre étoile.
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(fond.p);
      gl.uniform3fv(fond.u('uAvant'), avant);
      gl.uniform3fv(fond.u('uDroite'), droite);
      gl.uniform3fv(fond.u('uHaut'), haut);
      gl.uniform1f(fond.u('uTanX'), tanY * asp);
      gl.uniform1f(fond.u('uTanY'), tanY);
      gl.uniform3fv(fond.u('uSoleil'), soleilVue);
      gl.uniform3fv(fond.u('uCoulEtoile'), coulEtoile);
      const ciel = sys.ciel ?? { voie: [82, 76, 107], coeur: [128, 107, 89], axe: [0.3, 0.86, 0.4] as V3 };
      gl.uniform3fv(fond.u('uVoie'), c01(ciel.voie).map((x) => x * 1.0));
      gl.uniform3fv(fond.u('uCoeur'), c01(ciel.coeur));
      gl.uniform3fv(fond.u('uAxe'), ciel.axe);
      gl.uniform3fv(fond.u('uLoinDir'), ciel.lointaine?.dir ?? [0, 1, 0]);
      gl.uniform1f(fond.u('uLoinEclat'), ciel.lointaine?.eclat ?? 0);
      gl.uniform1f(fond.u('uTaille'), Math.max(0.00002, 1 - Math.cos(Math.atan(sys.etoile.rayon / Math.max(1, dEtoile)))));
      gl.bindBuffer(gl.ARRAY_BUFFER, tFond.b);
      lier(fond, [['aPos', 2, 0]], 8);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 2. Les astres, du plus lointain au plus proche, chacun avec sa propre profondeur.
      gl.enable(gl.DEPTH_TEST);
      const tous = sys.corps.map((c) => ({ c, rel: sub(c.pos, s.cam), d: Math.hypot(...sub(c.pos, s.cam)) })).sort((a, b) => b.d - a.d);
      for (const { c, rel, d } of tous) {
        const portee = c.anneaux ? c.anneaux.exterieur : c.asteroides ? c.rayon * 3.8 : c.rayon;
        // Trop petit pour se voir (moins d'un dixième de pixel) : un point d'étoile suffit, le fond s'en charge.
        if ((portee / d) * (H / (2 * tanY)) < 0.3) continue;
        // Derrière nous, entièrement.
        if (dot(rel, avant) < -portee) continue;
        // (Le masque de profondeur doit être ouvert, sinon l'effacement ne fait rien.)
        gl.depthMask(true);
        // (Le masque de profondeur doit être ouvert, sinon l'effacement ne fait rien.)
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        // Le plan proche se mesure le long du regard, pas en ligne droite : un astre sur le côté est « plus près »
        // dans l'axe qu'à vol d'oiseau. Une marge large (24 bits de profondeur, c'est assez fin).
        const near = Math.max(0.01, (d - portee * 1.05) * 0.25);
        const far = d + portee * 1.05;
        const vp = mult(perspective(s.champ, asp, near, far), vue);
        const soleilDir = norm(sub([0, 0, 0], c.pos));
        const P = c.monde.palette;
        // Le globe.
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.useProgram(astre.p);
        const U = astre.u;
        gl.uniformMatrix4fv(U('uVP'), false, vp);
        gl.uniform3fv(U('uCentre'), rel);
        gl.uniform1f(U('uRayon'), c.rayon);
        gl.uniform3fv(U('uSoleilDir'), soleilDir);
        gl.uniform3fv(U('uCam'), [0, 0, 0]);
        gl.uniform3fv(U('uCreux0'), c01(P.creux[0]));
        gl.uniform3fv(U('uCreux1'), c01(P.creux[1]));
        gl.uniform3fv(U('uTerre0'), c01(P.terres[0]));
        gl.uniform3fv(U('uTerre1'), c01(P.terres[1]));
        gl.uniform3fv(U('uBrume'), c01(P.brume));
        gl.uniform3fv(U('uNuage'), c01(P.nuage));
        gl.uniform1f(U('uNiveau'), P.niveau);
        gl.uniform1f(U('uNuages'), P.nuages);
        gl.uniform1f(U('uGraine'), (c.monde.graine % 1000) / 61);
        gl.uniform1f(U('uSorte'), c.sorte === 'lune' ? 2 : P.bandes ? 1 : 0);
        gl.uniform1f(U('uT'), s.t);
        gl.uniform1f(U('uCalottes'), P.calottes ? 1 : 0);
        gl.uniform1f(U('uLuisent'), P.luisent ? 1 : 0);
        const bandes = (P.bandes ?? [P.terres[0], P.terres[1], P.terres[0], P.terres[1], P.terres[0], P.terres[1]]).flatMap((b) => c01(b));
        gl.uniform3fv(U('uBandes'), new Float32Array(bandes));
        gl.bindBuffer(gl.ARRAY_BUFFER, tSphere.b);
        lier(astre, [['aPos', 3, 0]], 12);
        gl.drawArrays(gl.TRIANGLES, 0, tSphere.n / 3);
        // Les astéroïdes.
        const ce = ceintures.get(c.id);
        if (ce) {
          gl.useProgram(maille.p);
          gl.uniformMatrix4fv(maille.u('uVP'), false, vp);
          gl.uniformMatrix4fv(maille.u('uModel'), false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, rel[0], rel[1], rel[2], 1]));
          gl.uniform3fv(maille.u('uSoleilDir'), soleilDir);
          gl.uniform3fv(maille.u('uCoulEtoile'), coulEtoile);
          gl.bindBuffer(gl.ARRAY_BUFFER, ce.b);
          lier(
            maille,
            [
              ['aPos', 3, 0],
              ['aNor', 3, 12],
              ['aCol', 4, 24],
            ],
            40,
          );
          gl.drawArrays(gl.TRIANGLES, 0, ce.n / 10);
        }
        // Les anneaux, un peu inclinés, transparents, par-dessus.
        if (c.anneaux) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          gl.useProgram(pAnneau.p);
          const A = pAnneau.u;
          const inc = 0.35 + ((c.monde.graine % 100) / 100) * 0.4;
          gl.uniformMatrix4fv(A('uVP'), false, vp);
          gl.uniform3fv(A('uCentre'), rel);
          gl.uniform1f(A('uRi'), c.anneaux.interieur);
          gl.uniform1f(A('uRe'), c.anneaux.exterieur);
          gl.uniform3fv(A('uAxeA'), [1, 0, 0]);
          gl.uniform3fv(A('uAxeB'), [0, Math.sin(inc), Math.cos(inc)]);
          gl.uniform3fv(A('uCoul'), c01(c.anneaux.couleur));
          gl.uniform3fv(A('uSoleilDir'), soleilDir);
          gl.uniform1f(A('uRayon'), c.rayon);
          gl.uniform1f(A('uGraine'), c.monde.graine % 97);
          gl.bindBuffer(gl.ARRAY_BUFFER, tAnneau.b);
          lier(pAnneau, [['aPos', 2, 0]], 8);
          gl.drawArrays(gl.TRIANGLES, 0, tAnneau.n / 2);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
      }

      // 2.5. 6.91 : les stations (en mètres) : leur roue tourne lentement autour du moyeu (6.95 : une par planète).
      for (const station of sys.stations) {
        const rel = sub(station.pos, s.cam);
        const d = Math.hypot(rel[0], rel[1], rel[2]);
        if (d < 4000) {
          gl.clear(gl.DEPTH_BUFFER_BIT);
          const vpS = mult(perspective(s.champ, asp, Math.max(0.001, (d - 1.3) * 0.25), d + 1.5), vue);
          gl.useProgram(maille.p);
          gl.uniformMatrix4fv(maille.u('uVP'), false, vpS);
          gl.uniform3fv(maille.u('uSoleilDir'), soleilVue);
          gl.uniform3fv(maille.u('uCoulEtoile'), coulEtoile);
          const k = 0.001;
          const a = s.t * 0.035;
          for (const [t, ang] of [
            [tMoyeu, 0],
            [tRoue, a],
          ] as const) {
            const c = Math.cos(ang) * k;
            const sn = Math.sin(ang) * k;
            gl.uniformMatrix4fv(maille.u('uModel'), false, new Float32Array([c, 0, sn, 0, 0, k, 0, 0, -sn, 0, c, 0, rel[0], rel[1], rel[2], 1]));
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
            gl.drawArrays(gl.TRIANGLES, 0, t.n / 10);
          }
        }
      }

      // 2.6. 6.102 : les vaisseaux autonomes, qui croisent lentement autour des stations (l'horloge réelle : on les
      // retrouve là où ils en sont). Chacun à sa taille ; on ne les dessine qu'assez près pour les voir.
      if (autonomes.length) {
        const maintenant = Date.now() / 1000;
        for (const a of autonomes) {
          if (s.vaisseau.style === `perso:${a.id}`) continue;
          const { pos, avant: av, haut: hv } = positionCroisiere(a.croisiere, maintenant);
          const rel = sub(pos, s.cam);
          const d = Math.hypot(rel[0], rel[1], rel[2]);
          const taille = a.longueur / 1000;
          if (d > Math.max(40, taille * 2500)) continue;
          gl.clear(gl.DEPTH_BUFFER_BIT);
          const vpA = mult(perspective(s.champ, asp, Math.max(0.0005, (d - taille) * 0.25), d + taille + 1), vue);
          const k = 0.001;
          const az = cr(av, hv);
          gl.useProgram(maille.p);
          gl.uniformMatrix4fv(maille.u('uVP'), false, vpA);
          gl.uniformMatrix4fv(maille.u('uModel'), false, new Float32Array([av[0] * k, av[1] * k, av[2] * k, 0, hv[0] * k, hv[1] * k, hv[2] * k, 0, az[0] * k, az[1] * k, az[2] * k, 0, rel[0], rel[1], rel[2], 1]));
          gl.uniform3fv(maille.u('uSoleilDir'), soleilVue);
          gl.uniform3fv(maille.u('uCoulEtoile'), coulEtoile);
          const t = vaisseau(`perso:${a.id}`);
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
          gl.drawArrays(gl.TRIANGLES, 0, t.n / 10);
        }
      }

      // 3. Notre vaisseau (en mètres : un millième de kilomètre), au premier plan.
      if (!s.interieur) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        const vp = mult(perspective(s.champ, asp, 0.001, 20), vue);
        const v = s.vaisseau;
        const rel = sub(v.pos, s.cam);
        const k = 0.001;
        const cc = Math.cos(v.cap);
        const sc = Math.sin(v.cap);
        const cs = Math.cos(v.site);
        const ss = Math.sin(v.site);
        // x vers l'avant (cap, site), y vers le haut du vaisseau, z vers tribord.
        const ax: V3 = [cs * cc, ss, cs * sc];
        const ay0: V3 = [-ss * cc, cs, -ss * sc];
        const az0: V3 = [-sc, 0, cc];
        // 6.124.2 : le roulis, autour de son axe ; l'écart, sur le côté.
        const cr = Math.cos(v.roulis ?? 0);
        const sr = Math.sin(v.roulis ?? 0);
        const ay: V3 = [ay0[0] * cr + az0[0] * sr, ay0[1] * cr + az0[1] * sr, ay0[2] * cr + az0[2] * sr];
        const az: V3 = [az0[0] * cr - ay0[0] * sr, az0[1] * cr - ay0[1] * sr, az0[2] * cr - ay0[2] * sr];
        if (v.ecart) for (let i = 0; i < 3; i++) rel[i] = rel[i]! + az0[i]! * v.ecart;
        const model = new Float32Array([ax[0] * k, ax[1] * k, ax[2] * k, 0, ay[0] * k, ay[1] * k, ay[2] * k, 0, az[0] * k, az[1] * k, az[2] * k, 0, rel[0], rel[1], rel[2], 1]);
        gl.useProgram(maille.p);
        gl.uniformMatrix4fv(maille.u('uVP'), false, vp);
        gl.uniformMatrix4fv(maille.u('uModel'), false, model);
        gl.uniform3fv(maille.u('uSoleilDir'), soleilVue);
        gl.uniform3fv(maille.u('uCoulEtoile'), coulEtoile);
        const t = vaisseau(v.style);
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
        gl.drawArrays(gl.TRIANGLES, 0, t.n / 10);
      }
    },
    detruire() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
