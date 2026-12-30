// 6.59 : le moteur WebGL de la navigation, sans bibliothèque. D'abord le ciel et l'océan, peints pixel par pixel
// par un seul shader : la houle (sept vagues qui se croisent), le ciel qui s'y reflète (Fresnel), le soleil qui
// scintille, l'écume des crêtes, le sillage et la vague d'étrave, les maelströms qui tournoient, la brume au loin,
// les nuages. Puis les maillages, avec leur profondeur : les îles (la courbure de la Terre les fait monter de
// l'horizon), les navires, l'ancre ; et le gréement en fils. Tout est placé par rapport à la caméra (la mer fait
// 160 km : les flottants y perdraient leur précision).
import { ordreVoile } from '../domaine/modele3d';
import type { CielReel } from '../domaine/cielReel';
import { armerCielReel } from './cielGL';
import { ANNEAU_QUESTANILUS, AXE_QUESTANILUS, construireAnneauQuestanilus, construireHeliceQuestanilus, construireQuestanilus, HELICE_QUESTANILUS } from './questanilus';
import { construireAncre, construireChaloupe, construireGalion, construireIle, construirePavillons, ECUBIER, FLOTTANTS, type V3 } from './galion';
import type { Ile, Pavillon } from '../domaine/navigation';
import { vaisseauPerso } from './vaisseauxPerso';

/** 6.109 : un navire du Garage, du format de la Nef à celui du galion (x tribord, y haut, z proue ; 14 nombres par
 * sommet), en mètres, la quille un peu sous l'eau : un cinquième de sa hauteur. */
export function nefVersGalion(f: Float32Array, k = 1.25, voiles?: Int16Array): Float32Array {
  const n = f.length / 11;
  const o = new Float32Array(n * FLOTTANTS);
  let bas = Infinity;
  let haut = -Infinity;
  for (let i = 0; i < n; i++) {
    bas = Math.min(bas, f[i * 11 + 1]! * k);
    haut = Math.max(haut, f[i * 11 + 1]! * k);
  }
  const tirant = bas + (haut - bas) * 0.2;
  // 6.112 : chaque voile déployée : son haut (la vergue) et sa largeur, pour la hisser et la gonfler comme celles du
  // galion ; une voile serrée disparaît quand la sienne est hissée.
  const groupes = new Map<number, { haut: number; bas: number; g: number; d: number; avant: number; arriere: number }>();
  if (voiles)
    for (let i = 0; i < n; i++) {
      const c = voiles[Math.floor(i / 3)]!;
      if (c <= 0) continue;
      const q = groupes.get(c) ?? { haut: -Infinity, bas: Infinity, g: Infinity, d: -Infinity, avant: -Infinity, arriere: Infinity };
      const y = f[i * 11 + 1]! * k - tirant;
      q.haut = Math.max(q.haut, y);
      q.bas = Math.min(q.bas, y);
      q.g = Math.min(q.g, f[i * 11]! * k);
      q.d = Math.max(q.d, f[i * 11]! * k);
      q.avant = Math.max(q.avant, f[i * 11 + 2]! * k);
      q.arriere = Math.min(q.arriere, f[i * 11 + 2]! * k);
      groupes.set(c, q);
    }
  for (let i = 0; i < n; i++) {
    const s = i * 11;
    const x = f[s]! * k;
    const y = f[s + 1]! * k - tirant;
    let ext: [number, number, number, number] = [0, 0, 0, 0];
    const c = voiles?.[Math.floor(i / 3)] ?? 0;
    if (c > 0) {
      const q = groupes.get(c)!;
      const h = Math.max(0.01, q.haut - q.bas);
      // Une voile carrée (plus large que longue) se gonfle vers l'avant ; un foc, non (son creux est déjà là).
      const carree = q.d - q.g > q.avant - q.arriere;
      const u = (x - q.g) / Math.max(0.01, q.d - q.g);
      const v = (q.haut - y) / h;
      ext = [ordreVoile(c), q.haut, carree ? Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + 0.85 * v)) * h * 0.08 : 0, 0];
    } else if (c < 0) ext = [-ordreVoile(c), 0, 0, 0];
    o.set([x, y, f[s + 2]! * k, f[s + 3]!, f[s + 4]!, f[s + 5]!, f[s + 6]!, f[s + 7]!, f[s + 8]!, f[s + 9]! > 0 ? Math.min(1, f[s + 9]! * 0.8) : 0, ...ext], i * FLOTTANTS);
  }
  return o;
}

// ---------------------------------------------------------------- la houle, la même en JS et en GLSL

/** Les vagues : vecteur d'onde en multiples de 2π/2048 (la houle se répète tous les 2 048 m), amplitude. */
const VAGUES: [number, number, number][] = [
  [22, 9, 0.55],
  [-17, 31, 0.36],
  [47, 26, 0.22],
  [-40, 71, 0.14],
  [120, 61, 0.07],
  [-130, 190, 0.04],
  [310, 170, 0.02],
];
const PERIODE = 2048;
const kDe = (v: [number, number, number]) => [(v[0] * 2 * Math.PI) / PERIODE, (v[1] * 2 * Math.PI) / PERIODE] as const;

/** La hauteur de la mer en (x, z) monde, à l'instant t (les quatre grandes vagues suffisent pour le navire). */
export function hauteurMer(x: number, z: number, t: number, toutes = 4, houle = 1): number {
  let h = 0;
  for (let i = 0; i < toutes; i++) {
    const v = VAGUES[i]!;
    const [kx, kz] = kDe(v);
    const w = Math.sqrt(9.81 * Math.hypot(kx, kz));
    h += v[2] * Math.sin(kx * x + kz * z - w * t + i * 1.7);
  }
  return h * houle;
}

const GLSL_VAGUES = (() => {
  const lignes = VAGUES.map((v, i) => {
    const [kx, kz] = kDe(v);
    const k = Math.hypot(kx, kz);
    const w = Math.sqrt(9.81 * k);
    const lambda = (2 * Math.PI) / k;
    return `  { float f = clamp(1.0 - d / ${(lambda * 45).toFixed(1)}, 0.0, 1.0); float ph = ${kx.toFixed(6)} * p.x + ${kz.toFixed(6)} * p.y - ${w.toFixed(5)} * t + ${(i * 1.7).toFixed(2)};
    h += ${v[2].toFixed(3)} * sin(ph) * f; gx += ${(v[2] * kx).toFixed(6)} * cos(ph) * f; gz += ${(v[2] * kz).toFixed(6)} * cos(ph) * f; }`;
  });
  return `
uniform float uHoule;
vec3 vagues(vec2 p, float t, float d) {
  float h = 0.0; float gx = 0.0; float gz = 0.0;
${lignes.join('\n')}
  return vec3(h, gx, gz) * uHoule;
}`;
})();

// ---------------------------------------------------------------- les shaders

const VS_PLEIN = `
attribute vec2 aPos;
varying vec2 vNdc;
void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FS_OCEAN = `
precision highp float;
varying vec2 vNdc;
uniform vec3 uDroite; uniform vec3 uHaut; uniform vec3 uAvant;
uniform float uTanX; uniform float uTanY;
uniform float uCamH; uniform vec2 uOff; uniform float uT;
uniform vec3 uSoleil; uniform vec3 uCoulSoleil; uniform vec3 uZenith; uniform vec3 uHorizon;
uniform vec3 uEauFond; uniform vec3 uEauClaire; uniform float uVis; uniform float uNuit; uniform float uCouv;
uniform vec4 uSillage[16]; uniform vec4 uMael[2]; uniform vec4 uNavire;
uniform float uReel; uniform vec3 uGal;
float gNuage;
${GLSL_VAGUES}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * bruit(p); p *= 2.03; a *= 0.5; } return s; }
vec3 ciel(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(y, 0.45));
  float s = max(dot(d, uSoleil), 0.0);
  c += uCoulSoleil * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.22 + pow(s, 3.0) * 0.06) * (1.0 - uReel * uNuit);
  // 6.88 : la Voie lactée.
  if (uReel > 0.5 && uNuit > 0.05) {
    float b = dot(d, uGal);
    float n = bruit(d.xz * 9.0 + d.y * 5.0) * 0.6 + bruit(d.xz * 23.0 - d.y * 11.0) * 0.4;
    c += vec3(0.16, 0.16, 0.2) * exp(-b * b * 22.0) * (0.3 + 0.7 * n) * uNuit * uNuit * smoothstep(0.0, 0.25, d.y);
  }
  gNuage = 0.0;
  if (d.y > 0.005) {
    vec2 uv = d.xz / (d.y + 0.08) * 0.9 + vec2(uT * 0.004, uT * 0.0015);
    float n = fbm(uv * 1.7);
    float nuage = smoothstep(uCouv, uCouv + 0.28, n) * smoothstep(0.0, 0.18, d.y);
    vec3 cn = mix(vec3(1.0), uHorizon * 0.8, 0.25 + uNuit * 0.6) * (0.75 + 0.35 * fbm(uv * 4.0 + 3.0));
    c = mix(c, cn, nuage * 0.85);
    gNuage = nuage * 0.85;
    if (uNuit > 0.4) { float e = hash(floor(d.xz / (d.y + 0.2) * 300.0)); c += vec3(step(0.997, e)) * (uNuit - 0.4) * (1.0 - nuage) * (1.0 - uReel); }
  }
  return c;
}
void main() {
  vec3 dir = normalize(uAvant + uDroite * vNdc.x * uTanX + uHaut * vNdc.y * uTanY);
  vec3 col;
  if (dir.y >= -0.0005) { col = ciel(dir); }
  else {
    float t = uCamH / -dir.y;
    vec3 p = dir * t;
    vec2 w = p.xz + uOff;
    vec3 g = vagues(w, uT, t);
    vec3 n = normalize(vec3(-g.y, 1.0, -g.z));
    vec3 v = -dir;
    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 r = reflect(dir, n); r.y = abs(r.y) + 0.01;
    vec3 refl = ciel(normalize(r));
    // Le bleu de l'eau, plus clair sur les crêtes que le soleil traverse.
    vec3 eau = mix(uEauFond, uEauClaire, clamp(g.x * 0.45 + 0.35, 0.0, 1.0) * (0.6 + 0.4 * max(dot(uSoleil, vec3(0.0, 1.0, 0.0)), 0.0)));
    col = mix(eau, refl, fres);
    float sp = max(dot(r, uSoleil), 0.0);
    col += uCoulSoleil * (pow(sp, 1400.0) * 2.6 * (0.4 + 0.6 * bruit(w * 3.0 + uT * 0.6)) + pow(sp, 60.0) * 0.16) * (1.0 - uNuit * 0.8);
    // L'écume : les crêtes, le sillage, la vague d'étrave, les maelströms.
    float ecume = smoothstep(0.85, 1.25, g.x) * bruit(w * 0.7) * 0.6;
    vec2 q = p.xz;
    for (int i = 0; i < 15; i++) {
      vec4 a = uSillage[i]; vec4 b = uSillage[i + 1];
      if (a.w <= 0.0 || b.w <= 0.0) continue;
      vec2 ab = b.xy - a.xy; float l = max(dot(ab, ab), 0.001);
      float k = clamp(dot(q - a.xy, ab) / l, 0.0, 1.0);
      float age = mix(a.z, b.z, k);
      float larg = 1.6 + age * 0.22;
      float dd = length(q - a.xy - ab * k);
      ecume += exp(-dd / larg) * mix(a.w, b.w, k) * 0.42 * (0.35 + 0.65 * bruit(w * 1.6 + age)) * clamp(1.0 - age / 60.0, 0.0, 1.0);
    }
    if (uNavire.w > 0.0) {
      vec2 dn = q - uNavire.xy;
      float dl = length(dn);
      ecume += exp(-max(dl - 8.0, 0.0) / 3.0) * uNavire.w * 0.35 * bruit(w * 2.0 + uT);
    }
    for (int i = 0; i < 2; i++) {
      vec4 m = uMael[i];
      if (m.w <= 0.0) continue;
      vec2 dm = q - m.xy; float rm = length(dm);
      if (rm < m.z) {
        float ang = atan(dm.y, dm.x);
        float spir = sin(ang * 3.0 + log(rm + 1.0) * 9.0 - uT * 1.6);
        float f = 1.0 - rm / m.z;
        col = mix(col, uEauFond * 0.35, f * f * 0.8);
        ecume += smoothstep(0.6, 1.0, spir) * f * 0.9;
      }
    }
    col = mix(col, vec3(0.92, 0.95, 0.97) * (0.55 + 0.45 * (1.0 - uNuit)), clamp(ecume, 0.0, 0.9));
    col = mix(col, uHorizon, 1.0 - exp(-t / uVis));
  }
  // 6.88 : le ciel laisse passer les astres déjà dessinés, sauf sous ses nuages ; la mer les cache.
  gl_FragColor = vec4(col, uReel > 0.5 && dir.y >= -0.0005 ? gNuage : 1.0);
}`;

const VS_MAILLE = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aCol; attribute vec4 aExt;
uniform mat4 uModel; uniform mat4 uVP; uniform float uAllure; uniform float uT; uniform float uVent;
varying vec3 vMonde; varying vec3 vNor; varying vec4 vCol;
void main() {
  vec3 p = aPos;
  if (aExt.x > 0.0) {
    float h = clamp(uAllure - aExt.x + 1.0, 0.0, 1.0);
    h = h * h * (3.0 - 2.0 * h);
    p.y = aExt.y - (aExt.y - p.y) * max(h, 0.05);
    p.z += aExt.z * h * uVent * (0.85 + 0.15 * sin(uT * 0.9 + p.y * 0.3));
  }
  // 6.112 : une voile serrée (d'un navire importé) s'efface quand la sienne est hissée (sous la mer : rien ne se voit).
  if (aExt.x < -0.5 && clamp(uAllure + aExt.x + 1.0, 0.0, 1.0) > 0.5) p.y = -1000.0;
  if (aExt.w > 0.0) {
    float w = aExt.w;
    p.x += sin(uT * 7.0 - w * 7.0 + p.y * 0.8) * w * 0.45;
    p.y += sin(uT * 5.3 - w * 5.0) * w * 0.12;
  }
  vec4 m = uModel * vec4(p, 1.0);
  m.y -= dot(m.xz, m.xz) / 12742000.0;
  vMonde = m.xyz;
  vNor = mat3(uModel) * aNor;
  vCol = aCol;
  gl_Position = uVP * m;
}`;

const FS_MAILLE = `
precision highp float;
varying vec3 vMonde; varying vec3 vNor; varying vec4 vCol;
uniform vec3 uSoleil; uniform vec3 uCoulSoleil; uniform vec3 uZenith; uniform vec3 uHorizon;
uniform float uVis; uniform float uNuit; uniform vec2 uOff; uniform float uT; uniform float uEau;
${GLSL_VAGUES}
void main() {
  if (uEau > 0.5) { float h = vagues(vMonde.xz + uOff, uT, 0.0).x; if (vMonde.y < h - 0.05) discard; }
  else if (vMonde.y < 0.3) discard;
  vec3 n = normalize(gl_FrontFacing ? vNor : -vNor);
  // Un éclairage enveloppant ; la toile (claire) laisse passer le jour quand on la voit à contre-jour.
  float l = dot(n, uSoleil);
  float toile = smoothstep(0.62, 0.8, min(vCol.r, min(vCol.g, vCol.b)));
  float dif = max(l * 0.85 + 0.15, 0.0) + max(-l, 0.0) * 0.55 * toile;
  vec3 amb = mix(uHorizon, uZenith, 0.5 + 0.5 * n.y) * 0.55;
  vec3 c = vCol.rgb * (amb + uCoulSoleil * dif * 0.95);
  c += vCol.rgb * vCol.a * (0.6 + uNuit * 1.4);
  float d = length(vMonde);
  c = mix(c, uHorizon, 1.0 - exp(-d / uVis));
  gl_FragColor = vec4(c, 1.0);
}`;

const VS_LIGNE = `
attribute vec3 aPos; attribute vec3 aCol;
uniform mat4 uModel; uniform mat4 uVP;
varying vec3 vCol; varying float vD;
void main() { vec4 m = uModel * vec4(aPos, 1.0); m.y -= dot(m.xz, m.xz) / 12742000.0; vCol = aCol; vD = length(m.xyz); gl_Position = uVP * m; }`;
const FS_LIGNE = `
precision highp float;
varying vec3 vCol; varying float vD; uniform vec3 uHorizon; uniform float uVis; uniform float uLum;
void main() { gl_FragColor = vec4(mix(vCol * uLum, uHorizon, 1.0 - exp(-vD / uVis)), 1.0); }`;

// ---------------------------------------------------------------- les matrices

type M4 = Float32Array;
function perspective(fov: number, asp: number, pres: number, loin: number): M4 {
  const f = 1 / Math.tan(fov / 2);
  const m = new Float32Array(16);
  m[0] = f / asp;
  m[5] = f;
  m[10] = (loin + pres) / (pres - loin);
  m[11] = -1;
  m[14] = (2 * loin * pres) / (pres - loin);
  return m;
}
function mult(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + j]! * b[i * 4 + k]!;
    o[i * 4 + j] = s;
  }
  return o;
}
const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Le modèle d'un navire : son cap (0 = le nord, −z), son tangage et son roulis, sa position (relative à la caméra). */
export function modeleNavire(cap: number, tangage: number, roulis: number, pos: V3, echelle = 1): M4 {
  // Les axes locaux après tangage (autour de x) puis roulis (autour de z).
  const cp = Math.cos(tangage);
  const sp = Math.sin(tangage);
  const cr0 = Math.cos(roulis);
  const sr = Math.sin(roulis);
  const lx: V3 = [cr0, sr, 0];
  const ly: V3 = [-sr * cp, cr0 * cp, sp];
  const lz: V3 = [sr * sp, -cr0 * sp, cp];
  // Le cap : x local → (cos, 0, sin), z local → (sin, 0, −cos).
  const c = Math.cos(cap);
  const s = Math.sin(cap);
  const cap3 = (v: V3): V3 => [v[0] * c + v[2] * s, v[1], v[0] * s - v[2] * c];
  const X = cap3(lx);
  const Y = cap3(ly);
  const Z = cap3(lz);
  return new Float32Array([X[0] * echelle, X[1] * echelle, X[2] * echelle, 0, Y[0] * echelle, Y[1] * echelle, Y[2] * echelle, 0, Z[0] * echelle, Z[1] * echelle, Z[2] * echelle, 0, pos[0], pos[1], pos[2], 1]);
}
export const appliquer = (m: M4, p: V3): V3 => [m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!, m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!, m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2] + m[14]!];

// ---------------------------------------------------------------- la scène

export interface NavireScene {
  /** Position par rapport à la caméra (x est, z sud), cap, roulis, tangage. */
  pos: V3;
  cap: number;
  roulis: number;
  tangage: number;
  pavillon: Pavillon;
  allure: number;
  /** 6.74 : le Questanilus (et non le galion) : la rotation de son anneau, celle de son hélice. */
  sousMarin?: { anneau: number; helice: number };
  /** 6.77 : le Quest of the Seas, le navire pirate noir (et non le galion). */
  corsaire?: boolean;
  /** 6.109 : son propre navire du Garage (son id), à la place du galion. */
  perso?: string;
}

export interface Scene {
  t: number;
  /** La caméra : sa hauteur sur l'eau, sa position monde modulo 2 048 m (pour la houle), son regard. */
  camH: number;
  off: [number, number];
  avant: V3;
  soleil: V3;
  coulSoleil: V3;
  zenith: V3;
  horizon: V3;
  nuit: number;
  visibilite: number;
  couverture: number;
  moi: NavireScene & { ancre: number; profondeur: number };
  autres: NavireScene[];
  iles: { ile: Ile; pos: V3 }[];
  sillage: [number, number, number, number][];
  maelstroms: [number, number, number, number][];
  /** 6.60 : la force de la houle (1 : ordinaire ; le vent, l'orage, la tempête la creusent). */
  houle?: number;
  /** 6.60 : la chaloupe à l'eau, entre le navire et la plage. */
  chaloupe?: { pos: V3; cap: number; roulis: number };
  /** 6.81 : l'angle de vue vertical (radians ; 55° par défaut), et l'on est à bord, dedans : notre navire ne se dessine pas. */
  champ?: number;
  interieur?: boolean;
  /** 6.88 : le vrai ciel de cet instant. */
  cielReel?: CielReel;
  /** 6.123 : la canonnade du duel naval : les éclairs des bouches à feu et des coups au but (en lumière qui
   * s'ajoute), la fumée de la poudre et les gerbes d'eau (voilées) ; position par rapport à la caméra. Une gerbe
   * s'étire vers le haut (etire : fois sa largeur). */
  effets?: { pos: V3; taille: number; couleur: V3; alpha: number; additif?: boolean; etire?: number }[];
}

/** 6.123 : une tache ronde et douce, face à la caméra (les éclairs, la fumée, les gerbes). */
const VS_EFFET = `
attribute vec3 aPos; attribute vec4 aCol; attribute vec2 aUv;
uniform mat4 uVP; varying vec4 vCol; varying vec2 vUv;
void main() { vCol = aCol; vUv = aUv; gl_Position = uVP * vec4(aPos, 1.0); }`;
const FS_EFFET = `
precision mediump float;
varying vec4 vCol; varying vec2 vUv;
uniform float uAdditif;
void main() {
  float k = 1.0 - min(1.0, length(vUv));
  if (uAdditif > 0.5) { gl_FragColor = vec4(vCol.rgb * (k * k * 1.6 + pow(k, 6.0) * 2.0), 1.0); return; }
  gl_FragColor = vec4(vCol.rgb, vCol.a * smoothstep(0.0, 0.6, k));
}`;

interface Prog {
  p: WebGLProgram;
  u: (n: string) => WebGLUniformLocation | null;
  a: (n: string) => number;
}

export interface Moteur {
  /** Dessine ; 6.123 : rend la place à l'écran (0 à 1) des points demandés (par rapport à la caméra), s'ils sont devant. */
  dessiner(s: Scene, largeur: number, hauteur: number, reperes?: V3[]): ([number, number] | undefined)[];
  detruire(): void;
}

export function armerMoteur(toile: HTMLCanvasElement): Moteur | undefined {
  const gl = toile.getContext('webgl', { antialias: true, alpha: false }) as WebGLRenderingContext | null;
  if (!gl) return undefined;
  const compiler = (vs: string, fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'programme');
    const cu = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n) => (cu.has(n) ? cu.get(n)! : (cu.set(n, gl.getUniformLocation(p, n)), cu.get(n)!)), a: (n) => gl.getAttribLocation(p, n) };
  };
  const ocean = compiler(VS_PLEIN, FS_OCEAN);
  const cielReel = armerCielReel(gl);
  const maille = compiler(VS_MAILLE, FS_MAILLE);
  const fil = compiler(VS_LIGNE, FS_LIGNE);
  const effet = compiler(VS_EFFET, FS_EFFET);
  const tEffets = gl.createBuffer()!;
  const tampon = (d: Float32Array) => {
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return { b, n: d.length };
  };
  const plein = tampon(new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]));
  const galion = construireGalion();
  const coque = tampon(galion.tri);
  const greement = tampon(galion.lignes);
  // 6.77 : le Quest of the Seas, construit à la demande (on ne le voit que si on le prend).
  let corsaire: { coque: ReturnType<typeof tampon>; greement: ReturnType<typeof tampon> } | undefined;
  const corsaireDe = () => {
    if (!corsaire) {
      const c = construireGalion(true);
      corsaire = { coque: tampon(c.tri), greement: tampon(c.lignes) };
    }
    return corsaire;
  };
  const persos = new Map<string, ReturnType<typeof tampon>>();
  const persoDe = (id: string) => {
    if (!persos.has(id)) {
      const p = vaisseauPerso(id);
      if (!p) return undefined;
      persos.set(id, tampon(nefVersGalion(p.faces, 1.25, p.voiles)));
    }
    return persos.get(id);
  };
  const ancre = tampon(construireAncre());
  const chaloupe = tampon(construireChaloupe());
  // 6.74 : le Questanilus, son anneau-soleil et son hélice.
  const sousMarin = tampon(construireQuestanilus());
  const anneauSM = tampon(construireAnneauQuestanilus());
  const heliceSM = tampon(construireHeliceQuestanilus());
  const pavillons = new Map<Pavillon, ReturnType<typeof tampon>>();
  const pavillonDe = (p: Pavillon) => pavillons.get(p) ?? (pavillons.set(p, tampon(construirePavillons(p))), pavillons.get(p)!);
  const iles = new Map<string, ReturnType<typeof tampon>>();
  const ileDe = (i: Ile) => iles.get(i.id) ?? (iles.set(i.id, tampon(construireIle(i))), iles.get(i.id)!);
  const chaine = gl.createBuffer()!;

  const attacherMaille = (t: { b: WebGLBuffer }) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, t.b);
    const st = FLOTTANTS * 4;
    const lier = (n: string, taille: number, decal: number) => {
      const a = maille.a(n);
      if (a < 0) return;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, taille, gl.FLOAT, false, st, decal * 4);
    };
    lier('aPos', 3, 0);
    lier('aNor', 3, 3);
    lier('aCol', 4, 6);
    lier('aExt', 4, 10);
  };
  const attacherLigne = (b: WebGLBuffer) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const ap = fil.a('aPos');
    const ac = fil.a('aCol');
    gl.enableVertexAttribArray(ap);
    gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(ac);
    gl.vertexAttribPointer(ac, 3, gl.FLOAT, false, 24, 12);
  };

  return {
    dessiner(s, L, H, reperes = []) {
      if (toile.width !== L || toile.height !== H) {
        toile.width = L;
        toile.height = H;
      }
      gl.viewport(0, 0, L, H);
      const asp = L / H;
      const fov = s.champ ?? (55 * Math.PI) / 180;
      const tanY = Math.tan(fov / 2);
      const avant = norm(s.avant);
      const droite = norm(cr(avant, [0, 1, 0]));
      const haut = cr(droite, avant);
      // La vue : la caméra à l'origine, à s.camH au-dessus de l'eau.
      const vue = new Float32Array([droite[0], haut[0], -avant[0], 0, droite[1], haut[1], -avant[1], 0, droite[2], haut[2], -avant[2], 0, -dot(droite, [0, s.camH, 0]), -dot(haut, [0, s.camH, 0]), dot(avant, [0, s.camH, 0]), 1]);
      const vp = mult(perspective(fov, asp, 1.5, 90000), vue);

      // 0. 6.88 : le vrai ciel, à l'infini ; le ciel et l'océan se posent dessus.
      if (s.cielReel) {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        cielReel.dessiner(vp, s.cielReel, { voile: s.cielReel.nuit * 0.95, echelle: Math.min(2, devicePixelRatio || 1), champ: fov, H, jour: 1 - s.nuit });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      // 1. Le ciel et l'océan.
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(ocean.p);
      gl.uniform1f(ocean.u('uReel'), s.cielReel ? 1 : 0);
      gl.uniform3fv(ocean.u('uGal'), s.cielReel?.galaxie ?? [0, 1, 0]);
      gl.bindBuffer(gl.ARRAY_BUFFER, plein.b);
      const ap = ocean.a('aPos');
      gl.enableVertexAttribArray(ap);
      gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
      const U = ocean.u;
      gl.uniform3fv(U('uDroite'), droite);
      gl.uniform3fv(U('uHaut'), haut);
      gl.uniform3fv(U('uAvant'), avant);
      gl.uniform1f(U('uTanX'), tanY * asp);
      gl.uniform1f(U('uTanY'), tanY);
      gl.uniform1f(U('uCamH'), s.camH);
      gl.uniform2fv(U('uOff'), s.off);
      gl.uniform1f(U('uT'), s.t);
      gl.uniform3fv(U('uSoleil'), s.soleil);
      gl.uniform3fv(U('uCoulSoleil'), s.coulSoleil);
      gl.uniform3fv(U('uZenith'), s.zenith);
      gl.uniform3fv(U('uHorizon'), s.horizon);
      gl.uniform3fv(U('uEauFond'), [0.02 + s.horizon[0] * 0.05, 0.12 + s.horizon[1] * 0.08, 0.2 + s.horizon[2] * 0.1].map((v) => v * (1 - s.nuit * 0.7)));
      gl.uniform3fv(U('uEauClaire'), [0.05, 0.42, 0.46].map((v) => v * (1 - s.nuit * 0.75)));
      gl.uniform1f(U('uVis'), s.visibilite);
      gl.uniform1f(U('uNuit'), s.nuit);
      gl.uniform1f(U('uCouv'), s.couverture);
      gl.uniform1f(U('uHoule'), s.houle ?? 1);
      const sil = new Float32Array(64);
      s.sillage.slice(0, 16).forEach((p, i) => sil.set(p, i * 4));
      gl.uniform4fv(U('uSillage'), sil);
      const ma = new Float32Array(8);
      s.maelstroms.slice(0, 2).forEach((m, i) => ma.set(m, i * 4));
      gl.uniform4fv(U('uMael'), ma);
      gl.uniform4fv(U('uNavire'), [s.moi.pos[0], s.moi.pos[2], 0, Math.min(1, s.moi.allure / 3)]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disableVertexAttribArray(ap);
      gl.disable(gl.BLEND);

      // 2. Les maillages.
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(maille.p);
      const M = maille.u;
      gl.uniformMatrix4fv(M('uVP'), false, vp);
      gl.uniform3fv(M('uSoleil'), s.soleil);
      gl.uniform3fv(M('uCoulSoleil'), s.coulSoleil);
      gl.uniform3fv(M('uZenith'), s.zenith);
      gl.uniform3fv(M('uHorizon'), s.horizon);
      gl.uniform1f(M('uVis'), s.visibilite);
      gl.uniform1f(M('uNuit'), s.nuit);
      gl.uniform2fv(M('uOff'), s.off);
      gl.uniform1f(M('uT'), s.t);
      gl.uniform1f(M('uHoule'), s.houle ?? 1);
      const dessinerMaille = (t: { b: WebGLBuffer; n: number }, modele: M4, allure = 0, eau = 1) => {
        attacherMaille(t);
        gl.uniformMatrix4fv(M('uModel'), false, modele);
        gl.uniform1f(M('uAllure'), allure);
        gl.uniform1f(M('uVent'), Math.min(1, allure));
        gl.uniform1f(M('uEau'), eau);
        gl.drawArrays(gl.TRIANGLES, 0, t.n / FLOTTANTS);
      };
      for (const { ile, pos } of s.iles) dessinerMaille(ileDe(ile), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, pos[0], pos[1], pos[2], 1]), 0, 0);
      const navires = s.interieur ? [...s.autres] : [...s.autres, s.moi];
      const modeles = navires.map((n) => modeleNavire(n.cap, n.tangage, n.roulis, n.pos));
      navires.forEach((n, i) => {
        if (n.sousMarin) {
          // 6.74 : le Questanilus ; son anneau tourne autour de la coque, son hélice à la poupe.
          const md = modeles[i]!;
          const tourner = (a: number, p: V3) => {
            const c = Math.cos(a);
            const sn = Math.sin(a);
            return mult(md, new Float32Array([c, sn, 0, 0, -sn, c, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1]));
          };
          dessinerMaille(sousMarin, md);
          dessinerMaille(anneauSM, tourner(n.sousMarin.anneau, [0, AXE_QUESTANILUS, ANNEAU_QUESTANILUS]));
          dessinerMaille(heliceSM, tourner(n.sousMarin.helice, HELICE_QUESTANILUS));
          return;
        }
        // 6.109 : son propre navire, tel qu'importé (ni voiles du galion, ni pavillon).
        const perso = n.perso ? persoDe(n.perso) : undefined;
        if (perso) {
          // 6.112 : ses voiles se hissent avec l'allure, comme celles du galion.
          dessinerMaille(perso, modeles[i]!, n.allure);
          return;
        }
        dessinerMaille(n.corsaire ? corsaireDe().coque : coque, modeles[i]!, n.allure);
        dessinerMaille(pavillonDe(n.corsaire ? 'pirate' : n.pavillon), modeles[i]!, n.allure);
      });
      if (s.chaloupe) dessinerMaille(chaloupe, modeleNavire(s.chaloupe.cap, 0, s.chaloupe.roulis, s.chaloupe.pos));
      // L'ancre, qui descend au bout de sa chaîne.
      const mm = s.interieur ? modeleNavire(s.moi.cap, s.moi.tangage, s.moi.roulis, s.moi.pos) : modeles.at(-1)!;
      const ec = appliquer(mm, s.moi.sousMarin ? [0, 0, 0] : ECUBIER);
      const fond = -Math.min(s.moi.profondeur, 3 + s.moi.ancre * s.moi.profondeur);
      const posAncre: V3 = [ec[0], s.moi.ancre > 0 ? fond : ec[1] - 0.4, ec[2]];
      if (s.moi.sousMarin || s.interieur || s.moi.perso) {
        // Le Questanilus n'a ni ancre ni gréement (et, de l'intérieur, on ne voit pas la nôtre).
      } else if (s.moi.ancre <= 0) {
        // Rangée contre le bordé, sous l'écubier.
        dessinerMaille(ancre, modeleNavire(s.moi.cap + Math.PI / 2, 0, 0, [ec[0], ec[1] - 0.2, ec[2]], 0.8));
      } else dessinerMaille(ancre, modeleNavire(s.moi.cap + Math.PI / 2, 0.3, 0, posAncre, 0.8));

      // 3. Le gréement et la chaîne, en fils.
      gl.useProgram(fil.p);
      gl.uniformMatrix4fv(fil.u('uVP'), false, vp);
      gl.uniform3fv(fil.u('uHorizon'), s.horizon);
      gl.uniform1f(fil.u('uVis'), s.visibilite);
      gl.uniform1f(fil.u('uLum'), 1 - s.nuit * 0.6);
      navires.forEach((n, i) => {
        if (Math.hypot(n.pos[0], n.pos[2]) > 2500 || n.sousMarin || n.perso) return;
        const g = n.corsaire ? corsaireDe().greement : greement;
        attacherLigne(g.b);
        gl.uniformMatrix4fv(fil.u('uModel'), false, modeles[i]!);
        gl.drawArrays(gl.LINES, 0, g.n / 6);
      });
      if (s.moi.ancre > 0 && !s.moi.sousMarin && !s.interieur && !s.moi.perso) {
        const pts: number[] = [];
        const n = 12;
        // La chaîne s'arrête à la surface : sous l'eau, on ne la voit plus.
        const finChaine: V3 = [posAncre[0], Math.max(0, posAncre[1]), posAncre[2]];
        for (let k = 0; k < n; k++) {
          const f0 = k / n;
          const f1 = (k + 1) / n;
          // Une chaînette : elle pend un peu entre l'écubier et l'ancre.
          const P = (f: number): number[] => [ec[0] + (finChaine[0] - ec[0]) * f + Math.sin(f * Math.PI) * 0.8, ec[1] + (finChaine[1] - ec[1]) * f, ec[2] + (finChaine[2] - ec[2]) * f];
          pts.push(...P(f0), 0.15, 0.15, 0.17, ...P(f1), 0.15, 0.15, 0.17);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, chaine);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
        attacherLigne(chaine);
        gl.uniformMatrix4fv(fil.u('uModel'), false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
        gl.drawArrays(gl.LINES, 0, pts.length / 6);
      }
      // 4. 6.123 : la canonnade : d'abord la fumée et les gerbes (voilées), puis les éclairs (en lumière).
      if (s.effets?.length) {
        gl.useProgram(effet.p);
        gl.uniformMatrix4fv(effet.u('uVP'), false, vp);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        for (const add of [false, true]) {
          const sommets: number[] = [];
          for (const e of s.effets) {
            if (!!e.additif !== add) continue;
            const k = e.taille;
            const h = k * (e.etire ?? 1);
            // Une gerbe tient debout (son pied sur l'eau) ; le reste fait face à la caméra.
            const P = (x: number, y: number): number[] => (e.etire ? [e.pos[0] + droite[0] * x * k, e.pos[1] + (y + 1) * h * 0.5, e.pos[2] + droite[2] * x * k] : [e.pos[0] + (droite[0] * x + haut[0] * y) * k, e.pos[1] + (droite[1] * x + haut[1] * y) * k, e.pos[2] + (droite[2] * x + haut[2] * y) * k]);
            for (const [x, y] of [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, -1],
              [1, 1],
              [-1, 1],
            ] as const)
              sommets.push(...P(x, y), e.couleur[0], e.couleur[1], e.couleur[2], e.alpha, x, y);
          }
          if (!sommets.length) continue;
          if (add) gl.blendFunc(gl.ONE, gl.ONE);
          else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform1f(effet.u('uAdditif'), add ? 1 : 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, tEffets);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sommets), gl.DYNAMIC_DRAW);
          for (const [n, k, o] of [
            ['aPos', 3, 0],
            ['aCol', 4, 12],
            ['aUv', 2, 28],
          ] as const) {
            const a = effet.a(n);
            if (a < 0) continue;
            gl.enableVertexAttribArray(a);
            gl.vertexAttribPointer(a, k, gl.FLOAT, false, 36, o);
          }
          gl.drawArrays(gl.TRIANGLES, 0, sommets.length / 9);
          for (const n of ['aPos', 'aCol', 'aUv']) {
            const a = effet.a(n);
            if (a >= 0) gl.disableVertexAttribArray(a);
          }
        }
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
