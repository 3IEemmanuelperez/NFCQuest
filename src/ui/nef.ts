// 6.25 : la Nef, vaisseau-citadelle de Questaria, en trois dimensions (WebGL, sans bibliothèque).
// 6.44 : elle a un nom, la Questaberge ; et un habit de fil de fer, couleur du Donjon, au choix (Réglages).
// Un dessin à nous : une coque de navire, des échauguettes, un donjon crénelé, l'anneau-soleil du
// logo autour de la coque, et quatre réacteurs carrés disposés en ❖. Vue de loin, de dos, elle
// redevient le soleil de Questaria.
type V3 = [number, number, number];

const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const suivre = (p: V3, ...pas: [V3, number][]): V3 =>
  pas.reduce<V3>((q, [d, k]) => [q[0] + d[0] * k, q[1] + d[1] * k, q[2] + d[2] * k], p);

/** Toujours la même Nef : un hasard qui se répète. */
function graine(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const POUPE = -30;
export const PROUE = 46;
const ANNEAU_Z = -10;
const PIERRE: V3 = [0.56, 0.54, 0.53];
const SOMBRE: V3 = [0.3, 0.29, 0.31];
const CUIVRE: V3 = [0.78, 0.43, 0.18];
const LUEUR: V3 = [1, 0.78, 0.45];
const FEU: V3 = [1, 0.5, 0.15];
/** Les centres des quatre réacteurs : ❖. */
const REACTEURS: [number, number][] = [[0, 2.25], [2.25, 0], [0, -2.25], [-2.25, 0]];
const DEMI_REACTEUR = 1.9;

/** Demi-profil de la coque, du pont à la quille ; l'autre moitié est son reflet. */
const PROFIL: [number, number][] = [[0, 1], [0.6, 1], [0.72, 0.72], [1, 0.4], [1, 0], [0.78, -0.42], [0.42, -0.8], [0.1, -1.08]];
/** z, demi-largeur, demi-hauteur, hauteur du centre. Des ressauts, comme une muraille. */
const COUPES: [number, number, number, number][] = [
  [POUPE, 5.4, 5, 0], [-22, 6.2, 5.4, 0], [-21.6, 5.3, 4.7, 0], [-14, 5.6, 4.8, 0], [-4, 5.4, 4.5, 0],
  [-3.6, 4.7, 3.9, 0], [8, 4.5, 3.6, 0.1], [8.4, 3.9, 3.1, 0.2], [20, 3, 2.4, 0.5], [30, 1.7, 1.5, 1], [38, 0.6, 0.7, 1.7], [PROUE, 0.07, 0.1, 2.6],
];

/** Les faces (triangles) et, pour le fil de fer, les arêtes (segments), au même format de sommet. */
function construire(): { faces: Float32Array; aretes: Float32Array } {
  const s: number[] = [];
  const ar: number[] = [];
  const r = graine(1977);
  // 6.44 : les petites pièces de la muraille ne gardent que l'arête de leur dessus (sinon, une fourrure).
  let legeres = false;
  let premiere = false;
  const tri = (a: V3, b: V3, c: V3, coul: V3, feu = 0, tourne = 0) => {
    const n = unite(croix(moins(b, a), moins(c, a)));
    for (const p of [a, b, c]) s.push(...p, ...n, ...coul, feu, tourne);
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, coul: V3, feu = 0, tourne = 0) => {
    tri(a, b, c, coul, feu, tourne);
    tri(a, c, d, coul, feu, tourne);
    // Les lumières (fenêtres, feux) n'ont pas d'arête : en fil de fer, elles brillent pleines.
    if (feu > 0 || (legeres && !premiere)) return;
    premiere = false;
    const n = unite(croix(moins(b, a), moins(c, a)));
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) ar.push(...p, ...n, ...coul, 0, tourne, ...q, ...n, ...coul, 0, tourne);
  };
  /** Une boîte posée : centre de la base, trois axes, trois tailles (la dernière monte). */
  const boite = (p: V3, x: V3, y: V3, z: V3, a: number, b: number, h: number, coul: V3, tourne = 0, haut = 1) => {
    const coin = (i: number, j: number, k: number) =>
      suivre(p, [x, i * a * (k ? haut : 1)], [y, j * b * (k ? haut : 1)], [z, k * h]);
    const bas = [coin(-1, -1, 0), coin(1, -1, 0), coin(1, 1, 0), coin(-1, 1, 0)] as const;
    const sommet = [coin(-1, -1, 1), coin(1, -1, 1), coin(1, 1, 1), coin(-1, 1, 1)] as const;
    premiere = true;
    quad(sommet[0], sommet[1], sommet[2], sommet[3], coul, 0, tourne);
    quad(bas[0], bas[1], bas[2], bas[3], coul, 0, tourne);
    for (let i = 0; i < 4; i++) quad(bas[i]!, bas[(i + 1) % 4]!, sommet[(i + 1) % 4]!, sommet[i]!, coul, 0, tourne);
  };
  const X: V3 = [1, 0, 0];
  const Y: V3 = [0, 1, 0];
  const Z: V3 = [0, 0, 1];
  /** Un tronc de cône vertical : tours, toits, culs-de-lampe. */
  const tour = (cx: number, cz: number, y0: number, r0: number, y1: number, r1: number, coul: V3) => {
    const n = 10;
    const pt = (i: number, y: number, ray: number): V3 => [cx + Math.cos((i / n) * 2 * Math.PI) * ray, y, cz + Math.sin((i / n) * 2 * Math.PI) * ray];
    for (let i = 0; i < n; i++) quad(pt(i, y0, r0), pt(i + 1, y0, r0), pt(i + 1, y1, r1), pt(i, y1, r1), coul);
  };

  // --- La coque
  const point = (k: number, j: number, cote: number): V3 => {
    const [z, l, h, y] = COUPES[k]!;
    const [px, py] = PROFIL[j]!;
    return [cote * px * l, y + py * h, z];
  };
  for (let k = 0; k < COUPES.length - 1; k++)
    for (const c of [1, -1]) {
      for (let j = 0; j < PROFIL.length - 1; j++)
        quad(point(k, j, c), point(k, j + 1, c), point(k + 1, j + 1, c), point(k + 1, j, c), j === 3 ? SOMBRE : PIERRE);
      // le dessous de la quille
      if (c === 1) quad(point(k, 7, 1), point(k, 7, -1), point(k + 1, 7, -1), point(k + 1, 7, 1), CUIVRE);
    }
  for (const c of [1, -1]) for (let j = 0; j < PROFIL.length - 1; j++) tri([0, 0, POUPE], point(0, j, c), point(0, j + 1, c), SOMBRE);
  tri([0, 0, POUPE], point(0, 7, 1), point(0, 7, -1), SOMBRE);

  /** Un point sur la coque, avec ses axes : le long, en travers, vers le dehors. */
  const surCoque = (k: number, j: number, c: number, u: number, v: number) => {
    const a = point(k, j, c), b = point(k, j + 1, c), d = point(k + 1, j, c), e = point(k + 1, j + 1, c);
    const m = (i: 0 | 1 | 2) => (a[i] * (1 - v) + b[i] * v) * (1 - u) + (d[i] * (1 - v) + e[i] * v) * u;
    const p: V3 = [m(0), m(1), m(2)];
    const long = unite(moins(d, a));
    const travers = unite(moins(b, a));
    let dehors = unite(croix(long, travers));
    if (dehors[0] * p[0] + dehors[1] * (p[1] - COUPES[k]![3]) < 0) dehors = [-dehors[0], -dehors[1], -dehors[2]];
    return { p, long, travers, dehors };
  };
  const pans = COUPES.slice(0, -1)
    .map((c, k) => ({ k, long: COUPES[k + 1]![0] - c[0] }))
    .filter((p) => p.long > 1 && p.k < COUPES.length - 2);
  const total = pans.reduce((n, p) => n + p.long, 0);
  const pan = () => {
    let x = r() * total;
    for (const p of pans) if ((x -= p.long) <= 0) return p.k;
    return pans[0]!.k;
  };
  // Les mille pièces de la muraille : c'est leur petitesse qui rend la Nef immense.
  legeres = true;
  for (let i = 0; i < 1900; i++) {
    const { p, long, travers, dehors } = surCoque(pan(), Math.floor(r() * 7), r() < 0.5 ? 1 : -1, r(), 0.08 + r() * 0.84);
    const g = 0.75 + r() * 0.4;
    boite(p, long, travers, dehors, 0.1 + r() * r() * 1.3, 0.06 + r() * 0.3, 0.05 + r() * 0.24, r() < 0.05 ? CUIVRE : [PIERRE[0] * g, PIERRE[1] * g, PIERRE[2] * g]);
  }
  legeres = false;
  // Les fenêtres, allumées, par rangées.
  for (let i = 0; i < 420; i++) {
    const k = pan(), j = 2 + Math.floor(r() * 5), c = r() < 0.5 ? 1 : -1, v = 0.12 + r() * 0.76, u = r() * 0.9;
    const pasU = 0.34 / (COUPES[k + 1]![0] - COUPES[k]![0]);
    for (let n = 0, m = 3 + r() * 9; n < m; n++) {
      if (u + n * pasU > 0.98 || r() < 0.2) continue;
      const { p, long, travers, dehors } = surCoque(k, j, c, u + n * pasU, v);
      const q = suivre(p, [dehors, 0.05]);
      const e = (a: number, b: number) => suivre(q, [long, a * 0.055], [travers, b * 0.1]);
      quad(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), LUEUR, 0.55 + r() * 0.45);
    }
  }
  // Les membrures, sous le ventre.
  for (let z = -27; z < 26; z += 2.65) {
    const k = COUPES.findIndex((c, i) => z >= c[0] && z < (COUPES[i + 1]?.[0] ?? Infinity));
    const u = (z - COUPES[k]![0]) / (COUPES[k + 1]![0] - COUPES[k]![0]);
    for (const c of [1, -1])
      for (const j of [4, 5, 6]) {
        const a = surCoque(k, j, c, u, 0), b = surCoque(k, j, c, u, 1);
        const d = moins(b.p, a.p);
        boite(suivre(a.p, [d, 0.5]), a.travers, Z, a.dehors, Math.hypot(...d) / 2, 0.16, 0.34, SOMBRE);
      }
  }
  // Les échauguettes, le long des flancs : tourelle, toit pointu, cul-de-lampe et lanterne.
  for (const [z, x, y, t] of [[-26, 6, 0.6, 1.15], [-17, 5.8, 0.6, 1], [1, 5, 0.4, 0.9], [13, 4, 0.5, 0.75]] as const)
    for (const c of [1, -1]) {
      tour(c * x, z, y - 1.2 * t, 0.95 * t, y + 1.6 * t, 0.95 * t, PIERRE);
      tour(c * x, z, y + 1.6 * t, 1.25 * t, y + 4.4 * t, 0.02, CUIVRE);
      tour(c * x, z, y - 1.2 * t, 0.95 * t, y - 3 * t, 0.02, SOMBRE);
      tour(c * x, z, y + 1.55 * t, 0.95 * t, y + 1.6 * t, 1.25 * t, SOMBRE);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI;
        const o: V3 = [Math.cos(a), 0, Math.sin(a)];
        const p: V3 = [c * x + o[0] * 0.97 * t, y + 0.5 * t, z + o[2] * 0.97 * t];
        const e = (g: number, h: number) => suivre(p, [croix(o, Y), g * 0.09], [Y, h * 0.24]);
        quad(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), LUEUR, 1);
      }
    }
  // Le donjon et ses créneaux, sur le pont.
  for (const [z, a, b, y, h] of [[-23, 2.9, 5, 5, 2.4], [-24, 2, 3, 7.4, 2.6], [-8, 2, 5, 4.5, 1.6]] as const) {
    boite([0, y, z], X, Z, Y, a, b, h, PIERRE);
    for (let i = -b + 0.35; i <= b; i += 1)
      for (const c of [1, -1]) boite([c * (a - 0.2), y + h, z + i], X, Z, Y, 0.22, 0.28, 0.5, PIERRE);
    for (let i = -a + 0.35; i <= a; i += 1)
      for (const c of [1, -1]) boite([i, y + h, z + c * (b - 0.2)], X, Z, Y, 0.28, 0.22, 0.5, PIERRE);
    for (let i = -a + 0.5; i <= a - 0.3; i += 0.55) {
      const p: V3 = [i, y + h * 0.55, z - b - 0.03];
      const e = (g: number, k: number) => suivre(p, [X, g * 0.09], [Y, k * 0.24]);
      quad(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), LUEUR, 1);
    }
  }
  tour(0, -24, 10, 1.1, 12, 1.1, PIERRE);
  tour(0, -24, 12, 1.5, 16.5, 0.02, CUIVRE);

  // --- L'anneau-soleil : il tourne lentement autour de la coque.
  const RA = 11.5;
  const N = 64;
  const anneau = (i: number, ray: number, z: number): V3 => [Math.cos((i / N) * 2 * Math.PI) * ray, Math.sin((i / N) * 2 * Math.PI) * ray, ANNEAU_Z + z];
  for (let i = 0; i < N; i++) {
    const bord: [number, number][] = [[RA - 0.7, -1.1], [RA + 0.5, -1.1], [RA + 0.8, 0], [RA + 0.5, 1.1], [RA - 0.7, 1.1]];
    bord.forEach(([a, z], n) => {
      const [b, y] = bord[(n + 1) % bord.length]!;
      quad(anneau(i, a, z), anneau(i + 1, a, z), anneau(i + 1, b, y), anneau(i, b, y), n === 4 ? SOMBRE : i % 4 === 0 ? CUIVRE : PIERRE, 0, 1);
    });
    if (i % 2) {
      const e = (g: number, z: number) => anneau(i + 0.5 + g * 0.17, RA - 0.72, z);
      quad(e(-1, -0.5), e(1, -0.5), e(1, 0.5), e(-1, 0.5), LUEUR, 0.9, 1);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI;
    const o: V3 = [Math.cos(a), Math.sin(a), 0];
    const pointe = i % 2 ? 2.4 : 3.9;
    boite([o[0] * (RA + 0.5), o[1] * (RA + 0.5), ANNEAU_Z], croix(o, Z), Z, o, 1.05, 0.55, pointe, CUIVRE, 1, 0.02);
  }
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * 2 * Math.PI;
    const o: V3 = [Math.cos(a), Math.sin(a), 0];
    boite([o[0] * 3.6, o[1] * 3.6, ANNEAU_Z], croix(o, Z), Z, o, 0.55, 0.8, RA - 4.2, SOMBRE, 1, 0.6);
  }

  // --- Les réacteurs : ❖.
  const D = DEMI_REACTEUR;
  for (const [x, y] of REACTEURS) {
    const c = (i: number, d: number, z: number): V3 => [x + [0, d, 0, -d][i % 4]!, y + [d, 0, -d, 0][i % 4]!, POUPE + z];
    for (let i = 0; i < 4; i++) {
      quad(c(i, D, 0), c(i + 1, D, 0), c(i + 1, D, -1.8), c(i, D, -1.8), CUIVRE);
      quad(c(i, D, -1.8), c(i + 1, D, -1.8), c(i + 1, D - 0.25, -1.8), c(i, D - 0.25, -1.8), PIERRE);
    }
    quad(c(0, D - 0.25, -1.7), c(1, D - 0.25, -1.7), c(2, D - 0.25, -1.7), c(3, D - 0.25, -1.7), FEU, 1.25);
  }
  return { faces: new Float32Array(s), aretes: new Float32Array(ar) };
}

// ------------------------------------------------------------------ la trajectoire

const TAN = Math.tan((50 / 2) * (Math.PI / 180));
/** Où se tient la planète, à l'écran (de -1 à 1) : au fond, à gauche. */
export const PLANETE = { x: -0.42, y: 0.38 };
/** La Nef frôle nos têtes, un peu à droite : si près que l'anneau-soleil passe autour de nous. */
const DECALAGE = { droite: 4.3, haut: 7 };
const VITESSE = 3;
/** À cette distance, la Nef est plus petite qu'un point. */
const INVISIBLE = 45000;

function reperes(aspect: number) {
  const cap = unite([(PLANETE.x + 0.12) * TAN * aspect, (PLANETE.y - 0.03) * TAN, -1]);
  const droite0 = unite(croix(cap, [0, 1, 0]));
  const haut0 = croix(droite0, cap);
  const g = 0.2; // elle penche un peu
  const droite = suivre([0, 0, 0], [droite0, Math.cos(g)], [haut0, Math.sin(g)]);
  const haut = suivre([0, 0, 0], [haut0, Math.cos(g)], [droite0, -Math.sin(g)]);
  // Où nous sommes, vus de la Nef : pour que l'anneau passe entre deux de ses bras.
  const nous = Math.atan2(-DECALAGE.haut, -DECALAGE.droite) - g;
  const depart = suivre([0, 0, 0], [droite0, DECALAGE.droite], [haut0, DECALAGE.haut]);
  return { cap, droite, haut, depart, nous };
}

/** Le point du chemin où la pointe de la proue entre tout juste dans l'image. */
export function entree(aspect: number): number {
  const { cap, haut, depart } = reperes(aspect);
  for (let s = -80; s < 200; s += 0.05) {
    const p = suivre(depart, [cap, s + PROUE], [haut, 2.6]);
    if (p[2] < -0.5 && Math.abs(p[1]) < -p[2] * TAN && Math.abs(p[0]) < -p[2] * TAN * aspect) return s;
  }
  return 0;
}

/**
 * La distance parcourue à la seconde t. Vitesse égale tant qu'on la regarde passer (jusqu'à `lent`),
 * puis de plus en plus vite, sans à-coup, pour n'être plus qu'un point à `disparu`.
 */
export function chemin(t: number, depart: number, lent: number, disparu: number): number {
  if (t <= lent) return depart + VITESSE * t;
  const d = depart + VITESSE * lent;
  const k = VITESSE / d;
  const x = t - lent;
  const X = disparu - lent;
  return d * Math.exp(k * x + ((Math.log(INVISIBLE / d) - k * X) / (X * X)) * x * x);
}

// ------------------------------------------------------------------ le dessin

const SOMMETS = `
attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec2 aE;
uniform mat3 uR; uniform vec3 uT; uniform vec4 uProj; uniform vec2 uTour;
varying vec3 vP; varying vec3 vN; varying vec3 vL; varying vec3 vC; varying float vE;
void main() {
  vec3 p = aP; vec3 n = aN;
  if (aE.y > .5) {
    mat2 m = mat2(uTour.x, uTour.y, -uTour.y, uTour.x);
    p.xy = m * p.xy; n.xy = m * n.xy;
  }
  vec3 v = uR * p + uT;
  vP = v; vN = uR * n; vL = aP; vC = aC; vE = aE.x;
  gl_Position = vec4(v.x * uProj.x, v.y * uProj.y, v.z * uProj.z + uProj.w, -v.z);
}`;
const FRAGMENTS = `
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec3 vL; varying vec3 vC; varying float vE;
uniform float uDist; uniform float uVie;
// 6.44 : le fil de fer : uFil (0 ou 1), uTrait (1 pour les arêtes), uPh (la couleur du phosphore).
uniform float uFil; uniform float uTrait; uniform vec3 uPh;
// 6.70 : le soleil (la Nef : de flanc et un peu d'en bas ; l'avion : d'en haut).
uniform vec3 uSoleil; uniform float uMetal;
float h(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  if (uFil > .5) {
    if (uTrait > .5) { gl_FragColor = vec4(uPh * .95, 1.) * uVie; return; }
    // Les lumières brillent pleines ; les réacteurs, presque blancs.
    if (vE > 0.) { gl_FragColor = vec4(mix(uPh, vec3(1.), vE > 1.2 ? .45 : 0.) * min(vE, 1.1), 1.) * uVie; return; }
    // Les faces de cuivre sont « mappées » : une trame fine, comme un écran d'ordinateur de bord.
    if (distance(vC, vec3(.78, .43, .18)) < .05) {
      vec3 g = abs(fract(vL * 2.2) - .5);
      float trame = smoothstep(.43, .5, max(g.x, max(g.y, g.z)));
      float balaye = .5 + .5 * sin(vL.z * 1.3 + vL.y * .7);
      gl_FragColor = vec4(uPh * (.1 + .16 * balaye + .5 * trame), 1.) * uVie;
      return;
    }
    gl_FragColor = vec4(0., 0., 0., 1.) * uVie;
    return;
  }
  vec3 vue = normalize(-vP);
  vec3 n = normalize(vN);
  if (dot(n, vue) < 0.) n = -n;
  vec3 soleil = normalize(uSoleil);
  float d = max(dot(n, soleil), 0.);
  float grain = .82 + .2 * h(floor(vL * vec3(1.3, 1.3, .8) + .37)) + .14 * h(floor(vL * vec3(4.1, 4.1, 2.7) + .11));
  vec3 f = abs(fract(vL * vec3(1.3, 1.3, .8) + .37) - .5);
  float joint = smoothstep(.5, .47, max(f.z, max(f.x, f.y)));
  grain *= mix(1., .62 + .38 * joint, clamp(1.6 - uDist / 60., 0., 1.));
  // 6.70 : le métal poli de l'avion : ni joints ni grain de pierre, un reflet plus franc.
  if (uMetal > .5) grain = 1.;
  float lisere = pow(1. - max(dot(n, vue), 0.), 3.);
  vec3 c = vC * grain * (vec3(1.12, 1.02, .92) * d + vec3(.105, .098, .125) + vec3(.2, .1, .04) * max(-n.x, 0.) * .5);
  c += vec3(1., .75, .5) * pow(max(dot(reflect(-soleil, n), vue), 0.), 22.) * (.16 + uMetal * .3) + vec3(.5, .3, .18) * lisere * .12;
  if (vE > 0.) c = vC * vE * (vE > 1.2 ? 1. : .95);
  gl_FragColor = vec4(c, 1.) * uVie;
}`;
const SOMMETS_HALO = `
attribute vec2 aQ; uniform vec3 uC; uniform vec2 uTaille; uniform vec2 uP; varying vec2 vQ;
void main() { vQ = aQ; gl_Position = vec4(uC.xy * uP / -uC.z + aQ * uTaille, 0., 1.); }`;
const FRAGMENTS_HALO = `
precision mediump float; varying vec2 vQ; uniform float uF; uniform vec3 uTeinte; uniform vec3 uCoeur;
void main() {
  float r = length(vQ); float a = max(1. - r, 0.);
  vec3 c = uTeinte * a * a * .55 + uCoeur * pow(a, 9.) * .6;
  gl_FragColor = vec4(c * uF, 0.);
}`;

function programme(gl: WebGLRenderingContext, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("La Nef ne se dessine pas ici.");
  return p;
}

/**
 * 6.68 : une prise de vue libre de la Nef (pour les voyages) : ses axes et sa place dans l'espace de la caméra
 * (la caméra à l'origine, regardant vers -z), la rotation de l'anneau, la force des halos des réacteurs.
 */
export interface VueNef {
  droite: V3;
  haut: V3;
  cap: V3;
  T: V3;
  tour: number;
  /** De 0 (éteints) à 1 (pleine poussée), voire un peu plus. */
  halo: number;
  /** Fondu de toute la Nef (1 : pleine). */
  vie?: number;
  /** Champ de vision vertical, en degrés (50 par défaut, comme au générique). */
  champ?: number;
}

export interface Nef {
  /** Dessine la Nef `t` secondes après son arrivée. */
  dessiner(t: number, lent: number, disparu: number): void;
  /** 6.68 : dessine la Nef telle qu'on la voit d'ici ; `t` fait respirer les réacteurs. */
  dessinerVue(v: VueNef, t: number): void;
  /** 6.68 : où tombe à l'écran (en pixels CSS) un point de la Nef ; derrière la caméra : rien. */
  ecran(v: VueNef, p: V3): { x: number; y: number; z: number } | undefined;
  detruire(): void;
}

/** 6.68 : les réacteurs (centre de leur sortie, dans le repère de la Nef), pour y accrocher des flammes. */
export const SORTIES_REACTEURS: V3[] = REACTEURS.map(([x, y]) => [x, y, POUPE - 1.8]);

/**
 * 6.74 : un vaisseau au format de la Nef (la Questaberge, l'USS Questerprise, le Questafière…) : ses faces, ses
 * arêtes (pour le fil de fer), les sorties de ses réacteurs (pour les halos et les flammes), sa lumière.
 */
export interface ModeleVaisseau {
  faces: Float32Array;
  aretes?: Float32Array;
  sorties: V3[];
  /** La direction du soleil, dans le repère de la caméra. */
  soleil?: V3;
  /** 1 : du métal poli (ni joints ni grain de pierre). */
  metal?: number;
  /** La teinte des halos, et leur cœur. */
  teinte?: V3;
  coeur?: V3;
  /** La taille d'un halo (5,2 pour la Questaberge). */
  halo?: number;
  /** Les couleurs des flammes des réacteurs (au départ, au milieu, au bout), de 0 à 255. */
  flamme?: [V3, V3, V3];
}
let questaberge: ModeleVaisseau | undefined;
/** La Questaberge, telle qu'elle a toujours été. */
export function modeleQuestaberge(): ModeleVaisseau {
  if (!questaberge) {
    const { faces, aretes } = construire();
    questaberge = { faces, aretes, sorties: SORTIES_REACTEURS };
  }
  return questaberge;
}

/** 6.74 : la boîte d'une maille au format de la Nef (ce qui tourne compté sur toute sa rotation). */
export function etendueDe(faces: Float32Array): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  let rayon = 0;
  for (let i = 0; i < faces.length; i += 11) {
    if (faces[i + 10]! > 0.5) {
      rayon = Math.max(rayon, Math.hypot(faces[i]!, faces[i + 1]!));
      min[2] = Math.min(min[2], faces[i + 2]!);
      max[2] = Math.max(max[2], faces[i + 2]!);
      continue;
    }
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, faces[i + k]!);
      max[k] = Math.max(max[k]!, faces[i + k]!);
    }
  }
  return { min: [Math.min(min[0], -rayon), Math.min(min[1], -rayon), min[2]], max: [Math.max(max[0], rayon), Math.max(max[1], rayon), max[2]] };
}

/** 6.68 : la boîte de la Nef, dans son repère (anneau compris, sur toute sa rotation). */
export function etendueNef(): { min: V3; max: V3 } {
  const { faces } = construire();
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < faces.length; i += 11) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, faces[i + k]!);
      max[k] = Math.max(max[k]!, faces[i + k]!);
    }
  }
  // L'anneau tourne : sa portée vaut dans toutes les directions autour de l'axe.
  const rayon = Math.max(Math.abs(min[0]), Math.abs(max[0]), Math.abs(min[1]), Math.abs(max[1]));
  return { min: [-rayon, Math.min(min[1], -rayon), min[2]], max: [rayon, Math.max(max[1], rayon), max[2]] };
}

/** Prépare la Nef dans ce canevas. Sans WebGL, pas de Nef : le générique continue sans elle. */
export function armerNef(toile: HTMLCanvasElement, fil?: [number, number, number], forme?: Float32Array | ModeleVaisseau): Nef | undefined {
  // 6.70 : une maille nue (l'avion) ; 6.74 : ou un vaisseau complet (ses réacteurs, sa lumière).
  const maille = forme instanceof Float32Array ? forme : undefined;
  const modele = forme && !(forme instanceof Float32Array) ? forme : undefined;
  const sorties = modele ? modele.sorties : maille ? [] : SORTIES_REACTEURS;
  const gl = toile.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return undefined;
  let nef: WebGLProgram, halo: WebGLProgram;
  try {
    nef = programme(gl, SOMMETS, FRAGMENTS);
    halo = programme(gl, SOMMETS_HALO, FRAGMENTS_HALO);
  } catch {
    return undefined;
  }
  // 6.70 : une autre maille (l'avion), au même format ; sans fil de fer.
  const { faces: points, aretes } = maille ? { faces: maille, aretes: new Float32Array(0) } : modele ? { faces: modele.faces, aretes: modele.aretes ?? new Float32Array(0) } : construire();
  // 6.97 : la portée du vaisseau (sa plus grande distance au centre) : un vaisseau à sa taille réelle peut dépasser
  // la Questaberge de beaucoup ; les plans proche et lointain s'écartent d'autant.
  let portee = 0;
  for (let i = 0; i < points.length; i += 11) portee = Math.max(portee, Math.hypot(points[i]!, points[i + 1]!, points[i + 2]!));
  const marge = Math.max(90, portee * 1.1);
  const tampon = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  // 6.44 : les arêtes, pour le fil de fer.
  const tamponAretes = fil ? gl.createBuffer() : null;
  if (tamponAretes) {
    gl.bindBuffer(gl.ARRAY_BUFFER, tamponAretes);
    gl.bufferData(gl.ARRAY_BUFFER, aretes, gl.STATIC_DRAW);
  }
  const carre = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, carre);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const nombre = points.length / 11;
  const u = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const U = {
    R: u(nef, "uR"), T: u(nef, "uT"), P: u(nef, "uProj"), tour: u(nef, "uTour"), dist: u(nef, "uDist"), vie: u(nef, "uVie"),
    fil: u(nef, "uFil"), trait: u(nef, "uTrait"), ph: u(nef, "uPh"), soleil: u(nef, "uSoleil"), metal: u(nef, "uMetal"),
  };
  const H = { C: u(halo, "uC"), T: u(halo, "uTaille"), P: u(halo, "uP"), F: u(halo, "uF"), teinte: u(halo, "uTeinte"), coeur: u(halo, "uCoeur") };
  const lieux = (["aP", "aN", "aC", "aE"] as const).map((n) => gl.getAttribLocation(nef, n));
  const lieuQ = gl.getAttribLocation(halo, "aQ");

  let aspect = 0;
  let seuil = 0;
  /** La toile à la taille de l'écran ; faux si elle n'a pas encore de taille. */
  const dimensionner = (): boolean => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(toile.clientWidth * dpr), ht = Math.round(toile.clientHeight * dpr);
    if (!w || !ht) return false;
    if (toile.width !== w || toile.height !== ht) {
      toile.width = w;
      toile.height = ht;
    }
    if (aspect !== w / ht) {
      aspect = w / ht;
      seuil = entree(aspect);
    }
    gl.viewport(0, 0, w, ht);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    return true;
  };
  const peindre = (o: {
    droite: V3; haut: V3; cap: V3; T: V3; tour: number; dist: number; vie: number; pres: number; loin: number; halo: number; tan: number;
  }) => {
    const { droite, haut, cap, T, pres, loin, vie } = o;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ht = toile.height;
    const px = 1 / (o.tan * aspect), py = 1 / o.tan;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(nef);
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    [3, 3, 3, 2].reduce((of, n, i) => {
      gl.enableVertexAttribArray(lieux[i]!);
      gl.vertexAttribPointer(lieux[i]!, n, gl.FLOAT, false, 44, of * 4);
      return of + n;
    }, 0);
    gl.uniformMatrix3fv(U.R, false, [...droite, ...haut, ...cap]);
    gl.uniform3fv(U.T, T);
    gl.uniform4f(U.P, px, py, -(loin + pres) / (loin - pres), (-2 * loin * pres) / (loin - pres));
    gl.uniform2f(U.tour, Math.cos(o.tour), Math.sin(o.tour));
    gl.uniform1f(U.dist, o.dist);
    gl.uniform1f(U.vie, vie);
    gl.uniform1f(U.fil, fil ? 1 : 0);
    gl.uniform1f(U.trait, 0);
    gl.uniform3fv(U.soleil, modele?.soleil ?? (maille ? [0.35, 0.85, 0.4] : [0.78, -0.12, 0.42]));
    gl.uniform1f(U.metal, modele?.metal ?? (maille ? 1 : 0));
    if (fil) {
      gl.uniform3fv(U.ph, fil);
      // Les faces, noires (elles cachent ce qui est derrière), un peu en retrait pour laisser passer les arêtes.
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
    }
    gl.drawArrays(gl.TRIANGLES, 0, nombre);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (fil && tamponAretes) {
      gl.bindBuffer(gl.ARRAY_BUFFER, tamponAretes);
      [3, 3, 3, 2].reduce((of, n, i) => {
        gl.vertexAttribPointer(lieux[i]!, n, gl.FLOAT, false, 44, of * 4);
        return of + n;
      }, 0);
      gl.uniform1f(U.trait, 1);
      gl.drawArrays(gl.LINES, 0, aretes.length / 11);
    }
    for (const l of lieux) gl.disableVertexAttribArray(l);

    // Les halos des réacteurs, dès qu'on passe derrière elle ; de loin, ils la font étoile.
    if (o.halo <= 0) return;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(halo);
    gl.bindBuffer(gl.ARRAY_BUFFER, carre);
    gl.enableVertexAttribArray(lieuQ);
    gl.vertexAttribPointer(lieuQ, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(H.P, px, py);
    gl.uniform3fv(H.teinte, fil ?? modele?.teinte ?? [1, 0.42, 0.12]);
    gl.uniform3fv(H.coeur, fil ? fil.map((v) => 0.5 + v * 0.5) : (modele?.coeur ?? [1, 0.85, 0.6]));
    for (const [x, y, z] of sorties) {
      const c = suivre(T, [droite, x], [haut, y], [cap, z]);
      if (c[2] > -0.5) continue;
      const taille = Math.max(((modele?.halo ?? 5.2) * py) / -c[2], (5 * dpr * 2) / ht);
      gl.uniform3fv(H.C, c);
      gl.uniform2f(H.T, taille / aspect, taille);
      gl.uniform1f(H.F, o.halo);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disableVertexAttribArray(lieuQ);
  };
  return {
    dessiner(t, lent, disparu) {
      if (!dimensionner()) return;
      if (t < 0 || t >= disparu) return;
      const { cap, droite, haut, depart, nous } = reperes(aspect);
      const s = chemin(t, seuil, lent, disparu);
      const T = suivre(depart, [cap, s]);
      const vie = Math.min(1, (disparu - t) / 3);
      const derriere = Math.min(1, Math.max(0, (s + POUPE - 2) / 22));
      const souffle = 0.92 + 0.05 * Math.sin(t * 5.1) + 0.03 * Math.sin(t * 13.7);
      peindre({
        droite, haut, cap, T,
        tour: nous + 0.07 * (t - (-ANNEAU_Z - seuil) / VITESSE),
        dist: Math.max(s, 0),
        vie,
        // Le plan proche suit la Nef : la profondeur reste précise jusqu'au bout.
        pres: Math.max(0.4, s - 70),
        loin: Math.max(s, 0) + 120,
        halo: derriere * souffle * vie * (s > 900 ? 0.45 : 0.75),
        tan: TAN,
      });
    },
    dessinerVue(v, t) {
      if (!dimensionner()) return;
      const tan = Math.tan(((v.champ ?? 50) / 2) * (Math.PI / 180));
      const dist = Math.hypot(...v.T);
      const souffle = 0.92 + 0.05 * Math.sin(t * 5.1) + 0.03 * Math.sin(t * 13.7);
      peindre({
        droite: v.droite, haut: v.haut, cap: v.cap, T: v.T, tour: v.tour, dist,
        vie: v.vie ?? 1,
        pres: Math.max(0.4, dist - marge),
        loin: dist + marge + 30,
        halo: v.halo * souffle * (v.vie ?? 1) * 0.75,
        tan,
      });
    },
    ecran(v, p) {
      const c = suivre(v.T, [v.droite, p[0]], [v.haut, p[1]], [v.cap, p[2]]);
      if (c[2] > -0.1) return undefined;
      const tan = Math.tan(((v.champ ?? 50) / 2) * (Math.PI / 180));
      const w = toile.clientWidth, h = toile.clientHeight;
      const nx = c[0] / (-c[2] * tan * (w / h)), ny = c[1] / (-c[2] * tan);
      return { x: (nx * 0.5 + 0.5) * w, y: (0.5 - ny * 0.5) * h, z: -c[2] };
    },
    detruire() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

// ------------------------------------------------------------------ la planète

/** Peinte une seule fois : une sphère éclairée de la droite, des mers, des terres, des nuages, une brume. */
export function peindrePlanete(toile: HTMLCanvasElement, cote = 560) {
  toile.width = toile.height = cote;
  const g = toile.getContext("2d");
  if (!g) return;
  const image = g.createImageData(cote, cote);
  const r = graine(1138);
  const table = Float32Array.from({ length: 4096 }, () => r());
  const val = (x: number, y: number, z: number) => table[(x * 73 + y * 179 + z * 283) & 4095]!;
  const lisse = (t: number) => t * t * (3 - 2 * t);
  const bruit = (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const u = lisse(x - i), v = lisse(y - j), w = lisse(z - k);
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    const face = (n: number) => l(l(val(i, j, n), val(i + 1, j, n), u), l(val(i, j + 1, n), val(i + 1, j + 1, n), u), v);
    return l(face(k), face(k + 1), w);
  };
  const fbm = (x: number, y: number, z: number, n: number) => {
    let s = 0, a = 0.5;
    for (let o = 0; o < n; o++, a /= 2, x = x * 2.03 + 11, y = y * 2.03 + 5, z = z * 2.03 + 7) s += a * bruit(x, y, z);
    return s;
  };
  const L = unite([0.78, 0.2, 0.32]);
  const R = 0.86;
  for (let j = 0; j < cote; j++)
    for (let i = 0; i < cote; i++) {
      const x = ((i + 0.5) / cote) * 2 - 1, y = 1 - ((j + 0.5) / cote) * 2;
      const d = Math.hypot(x, y);
      if (d > 1) continue;
      const o = (j * cote + i) * 4;
      const nx = x / R, ny = y / R;
      const jour = (nx * L[0] + ny * L[1]) / Math.max(1, d / R);
      if (d > R) {
        // la brume, dehors
        const a = Math.pow(1 - (d - R) / (1 - R), 3.2) * Math.max(0, Math.min(1, jour * 1.3 + 0.12)) * 0.6;
        image.data.set([255, 150, 74, a * 255], o);
        continue;
      }
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lum = nx * L[0] + ny * L[1] + nz * L[2];
      const e = Math.max(0, Math.min(1, (lum + 0.06) / 0.9));
      const terre = fbm(nx * 2.1 + 5, ny * 2.1 + 9, nz * 2.1 + 3, 6);
      const nuage = Math.max(0, fbm(nx * 2.6 + 20 + terre, ny * 5 + 3, nz * 2.6 + 8, 5) - 0.47) * 3.4;
      const sol = terre > 0.5 ? [150 + (terre - 0.5) * 420, 84 + (terre - 0.5) * 300, 44 + (terre - 0.5) * 190] : [38 + terre * 50, 30 + terre * 44, 52 + terre * 54];
      const bord = Math.pow(1 - nz, 2.6) * 0.85;
      const n = Math.min(1, nuage);
      const c = [0, 1, 2].map((q) => ((sol[q]! * (1 - n) + [250, 222, 192][q]! * n) * (1 - bord) + [255, 156, 84][q]! * bord) * Math.pow(e, 0.9));
      const lissage = Math.min(1, ((R - d) * cote) / 2);
      image.data.set([c[0]!, c[1]!, c[2]!, 255 * Math.max(lissage, 0.5)], o);
    }
  g.putImageData(image, 0, 0);
}

/**
 * 6.44 : la planète en fil de fer, couleur du Donjon : un globe de méridiens et de parallèles, la face
 * cachée effacée, un liseré plus vif du côté du soleil.
 */
export function peindrePlaneteFil(toile: HTMLCanvasElement, ph: [number, number, number], cote = 560) {
  toile.width = toile.height = cote;
  const g = toile.getContext("2d");
  if (!g) return;
  const c = cote / 2;
  const R = cote * 0.43;
  const coul = (a: number) => `rgba(${ph.map((v) => Math.round(v * 255)).join(",")}, ${a})`;
  g.clearRect(0, 0, cote, cote);
  // Le globe, vu un peu de haut et penché : chaque point (latitude, longitude) projeté, la face cachée sautée.
  const incl = 0.38;
  const axe = -0.35;
  const projeter = (lat: number, lon: number) => {
    let x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
    // inclinaison vers nous
    [y, z] = [y * Math.cos(incl) - z * Math.sin(incl), y * Math.sin(incl) + z * Math.cos(incl)];
    // penché
    [x, y] = [x * Math.cos(axe) - y * Math.sin(axe), x * Math.sin(axe) + y * Math.cos(axe)];
    return { x: c + x * R, y: c - y * R, devant: z > 0 };
  };
  const ligne = (pts: { x: number; y: number; devant: boolean }[], a: number, largeur: number) => {
    g.strokeStyle = coul(a);
    g.lineWidth = largeur;
    g.beginPath();
    let dedans = false;
    for (const p of pts) {
      if (!p.devant) {
        dedans = false;
        continue;
      }
      if (dedans) g.lineTo(p.x, p.y);
      else g.moveTo(p.x, p.y);
      dedans = true;
    }
    g.stroke();
  };
  const pas = 96;
  for (let i = -5; i <= 5; i++) {
    const lat = (i / 6) * (Math.PI / 2);
    ligne(Array.from({ length: pas + 1 }, (_, k) => projeter(lat, (k / pas) * 2 * Math.PI)), i === 0 ? 0.75 : 0.45, cote / 400);
  }
  for (let j = 0; j < 18; j++) {
    const lon = (j / 18) * 2 * Math.PI;
    ligne(Array.from({ length: pas + 1 }, (_, k) => projeter(-Math.PI / 2 + (k / pas) * Math.PI, lon)), 0.4, cote / 420);
  }
  // Le contour, et son liseré du côté du soleil (en haut à droite).
  g.strokeStyle = coul(0.9);
  g.lineWidth = cote / 220;
  g.beginPath();
  g.arc(c, c, R, 0, 2 * Math.PI);
  g.stroke();
  const lueur = g.createRadialGradient(c + R * 0.55, c - R * 0.35, R * 0.2, c, c, R * 1.25);
  lueur.addColorStop(0, coul(0));
  lueur.addColorStop(0.75, coul(0));
  lueur.addColorStop(0.82, coul(0.22));
  lueur.addColorStop(1, coul(0));
  g.fillStyle = lueur;
  g.beginPath();
  g.arc(c, c, R * 1.25, 0, 2 * Math.PI);
  g.fill();
}

/** 6.44 : la couleur du phosphore (--ph), en composantes de 0 à 1. */
export function couleurPhosphore(): [number, number, number] {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--ph-rgb").split(",").map((x) => Number(x.trim()) / 255);
  return v.length === 3 && v.every((x) => Number.isFinite(x)) ? (v as [number, number, number]) : [0.27, 0.94, 0.42];
}
