// 6.88 : le vrai ciel, calculé pour la date, l'heure et le lieu réels. Des formules simples, à la précision de
// l'œil nu (quelques dixièmes de degré) : le soleil, la lune (avec ses principales perturbations et sa parallaxe),
// les planètes visibles (éléments képlériens du JPL, valables de 1800 à 2050), et les étoiles du catalogue.
// Les directions « monde » suivent les moteurs de Questaria : x à l'est, y en haut, z au sud (le nord est en −z).

export type V3 = [number, number, number];

const RAD = Math.PI / 180;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
const norm360 = (d: number) => ((d % 360) + 360) % 360;

/** Jours depuis J2000.0 (le 1er janvier 2000 à midi, temps universel). */
export const joursJ2000 = (date: Date) => date.getTime() / 86400000 + 2440587.5 - 2451545.0;

/** L'heure sidérale locale (degrés), à la longitude donnée (est positive). */
export const tempsSideral = (d: number, longitude: number) => norm360(280.46061837 + 360.98564736629 * d + longitude);

/** L'obliquité de l'écliptique (degrés). */
const obliquite = (d: number) => 23.439 - 0.00000036 * d;

/** De l'écliptique (longitude, latitude) à l'équateur (ascension droite, déclinaison), en degrés. */
export function eclVersEq(lon: number, lat: number, d: number): { ra: number; dec: number } {
  const e = obliquite(d);
  const x = cos(lat) * cos(lon);
  const y = cos(lat) * sin(lon) * cos(e) - sin(lat) * sin(e);
  const z = cos(lat) * sin(lon) * sin(e) + sin(lat) * cos(e);
  return { ra: norm360(Math.atan2(y, x) / RAD), dec: Math.asin(Math.max(-1, Math.min(1, z))) / RAD };
}

/** La direction locale d'un astre (ascension droite et déclinaison en degrés), pour une heure sidérale et une latitude. */
export function direction(ra: number, dec: number, lst: number, latitude: number): V3 {
  const H = lst - ra;
  const est = -cos(dec) * sin(H);
  const nord = sin(dec) * cos(latitude) - cos(dec) * cos(H) * sin(latitude);
  const haut = sin(dec) * sin(latitude) + cos(dec) * cos(H) * cos(latitude);
  return [est, haut, -nord];
}

/** Hauteur (degrés au-dessus de l'horizon) et azimut (degrés, depuis le nord vers l'est) d'une direction. */
export const hauteurDe = (v: V3) => Math.asin(Math.max(-1, Math.min(1, v[1]))) / RAD;
export const azimutDe = (v: V3) => norm360(Math.atan2(v[0], -v[2]) / RAD);

/** Le soleil : longitude écliptique et position équatoriale. */
export function soleil(d: number) {
  const g = norm360(357.529 + 0.98560028 * d);
  const q = norm360(280.459 + 0.98564736 * d);
  const lon = norm360(q + 1.915 * sin(g) + 0.02 * sin(2 * g));
  return { lon, ...eclVersEq(lon, 0, d), anomalie: g };
}

/** La lune : position (géocentrique), sa phase (0 nouvelle, 0,5 pleine, croissante puis décroissante) et sa part éclairée. */
export function lune(d: number) {
  const L = norm360(218.316 + 13.176396 * d);
  const M = norm360(134.963 + 13.064993 * d);
  const F = norm360(93.272 + 13.22935 * d);
  const D = norm360(297.85 + 12.190749 * d);
  const Ms = norm360(357.529 + 0.98560028 * d);
  const lon =
    L +
    6.289 * sin(M) -
    1.274 * sin(M - 2 * D) +
    0.658 * sin(2 * D) -
    0.186 * sin(Ms) -
    0.059 * sin(2 * M - 2 * D) -
    0.057 * sin(M - 2 * D + Ms) +
    0.053 * sin(M + 2 * D) +
    0.046 * sin(2 * D - Ms) +
    0.041 * sin(M - Ms) -
    0.035 * sin(D) -
    0.031 * sin(M + Ms);
  const lat = 5.128 * sin(F) - 0.173 * sin(F - 2 * D) - 0.055 * sin(M - F - 2 * D) - 0.046 * sin(M + F - 2 * D) + 0.033 * sin(F + 2 * D) + 0.017 * sin(2 * M + F);
  const s = soleil(d);
  const elong = norm360(lon - s.lon);
  return { lon: norm360(lon), lat, ...eclVersEq(norm360(lon), lat, d), phase: elong / 360, eclairee: (1 - cos(elong)) / 2 };
}

/** Les éléments des planètes (J2000) et leur dérive par siècle : a, e, I, L, ϖ, Ω. */
const ELEMENTS: Record<string, [number[], number[]]> = {
  mercure: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  ],
  venus: [
    [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  ],
  terre: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  saturne: [
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
};
export const PLANETES = ['mercure', 'venus', 'mars', 'jupiter', 'saturne'] as const;
export type Planete = (typeof PLANETES)[number];
/** Leur éclat moyen (magnitude), pour la taille du point. */
const ECLAT: Record<Planete, number> = { mercure: 0, venus: -4.2, mars: 0.7, jupiter: -2.3, saturne: 0.6 };

function heliocentrique(nom: string, T: number): V3 {
  const [e0, de] = ELEMENTS[nom]!;
  const [a, e, I, L, w, O] = e0.map((v, i) => v + de[i]! * T) as [number, number, number, number, number, number];
  const om = w - O;
  let M = norm360(L - w);
  if (M > 180) M -= 360;
  // Kepler, par itérations (en radians).
  const Mr = M * RAD;
  let E = Mr + e * Math.sin(Mr);
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const x = (cos(om) * cos(O) - sin(om) * sin(O) * cos(I)) * xp + (-sin(om) * cos(O) - cos(om) * sin(O) * cos(I)) * yp;
  const y = (cos(om) * sin(O) + sin(om) * cos(O) * cos(I)) * xp + (-sin(om) * sin(O) + cos(om) * cos(O) * cos(I)) * yp;
  const z = sin(om) * sin(I) * xp + cos(om) * sin(I) * yp;
  return [x, y, z];
}

/** Une planète vue de la Terre : position équatoriale et éclat. */
export function planete(nom: Planete, d: number) {
  const T = d / 36525;
  const p = heliocentrique(nom, T);
  const t = heliocentrique('terre', T);
  const g: V3 = [p[0] - t[0], p[1] - t[1], p[2] - t[2]];
  const lon = norm360(Math.atan2(g[1], g[0]) / RAD);
  const lat = Math.atan2(g[2], Math.hypot(g[0], g[1])) / RAD;
  return { ...eclVersEq(lon, lat, d), mag: ECLAT[nom] };
}

/** La couleur d'une étoile, de son indice B−V (bleutée à rougeâtre). */
export function couleurEtoile(bv: number): V3 {
  const t = Math.max(-0.4, Math.min(2, bv));
  if (t < 0.4) return [0.72 + t * 0.5, 0.8 + t * 0.3, 1];
  if (t < 1.0) return [1, 0.95 - (t - 0.4) * 0.25, 0.9 - (t - 0.4) * 0.6];
  return [1, 0.8 - (t - 1) * 0.2, 0.55 - (t - 1) * 0.2];
}

/** Le pôle nord galactique (pour orienter la Voie lactée). */
export const POLE_GALACTIQUE = { ra: 192.85948, dec: 27.12825 };
